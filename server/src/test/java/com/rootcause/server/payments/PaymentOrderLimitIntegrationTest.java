package com.rootcause.server.payments;

import com.rootcause.server.user.Role;
import com.rootcause.server.user.User;
import com.rootcause.server.user.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** A user can't start payment orders endlessly (each one is a call to Razorpay and a row here). */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class PaymentOrderLimitIntegrationTest {

    @Autowired
    private MockMvc mvc;
    @Autowired
    private PaymentRepository payments;
    @Autowired
    private UserRepository users;

    @Test
    void theEleventhOrderInAnHourIsRefusedBeforeRazorpayIsAsked() throws Exception {
        User u = users.save(new User("ZZ Buyer", "zz-buyer-" + UUID.randomUUID() + "@test.local", "ZZ", "hash", Role.USER));
        for (int i = 0; i < PaymentController.MAX_ORDERS_PER_HOUR; i++) {
            payments.save(new PaymentEntity(u.getId(), "pro", "order_zz" + UUID.randomUUID().toString().substring(0, 10),
                    49900, "INR"));
        }
        var signedIn = new UsernamePasswordAuthenticationToken(u, null, List.of(new SimpleGrantedAuthority("ROLE_USER")));
        mvc.perform(post("/api/payments/order").with(authentication(signedIn))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"planId\":\"pro\"}"))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.error").value("too_many_orders"));
    }
}
