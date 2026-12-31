package com.rootcause.server.demo;

import com.rootcause.server.catalog.CheckResultRepository;
import com.rootcause.server.catalog.ServiceEntity;
import com.rootcause.server.catalog.ServiceRepository;
import com.rootcause.server.user.Role;
import com.rootcause.server.user.User;
import com.rootcause.server.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.config.AutowireCapableBeanFactory;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.transaction.annotation.Transactional;

import java.lang.reflect.Constructor;
import java.lang.reflect.Parameter;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** A host can run several copies of the server on one database; together they keep one shop alive. */
@SpringBootTest
@Transactional
class SampleDataTwoCopiesIntegrationTest {

    @Autowired
    private ApplicationContext context;
    @Autowired
    private ServiceRepository services;
    @Autowired
    private CheckResultRepository checks;
    @Autowired
    private UserRepository users;

    private final String owner = "zz-sample-" + UUID.randomUUID() + "@test.local";
    private SampleData first;
    private SampleData second;

    /** Sample data is switched off in tests, so each of these is a switched-on copy of its own. */
    private SampleData copy() throws Exception {
        AutowireCapableBeanFactory beans = context.getAutowireCapableBeanFactory();
        Constructor<?> constructor = SampleData.class.getConstructors()[0];
        Object[] args = Arrays.stream(constructor.getParameters()).map(Parameter::getType)
                .map(t -> t == boolean.class ? (Object) true : beans.getBean(t)).toArray();
        return (SampleData) constructor.newInstance(args);
    }

    @BeforeEach
    void theSecondCopyStartsAfterTheFirst() throws Exception {
        users.save(new User("ZZ Sample", owner, "ZZ", "hash", Role.USER));
        first = copy();
        first.addFor(owner);
        second = copy();
        second.run(new DefaultApplicationArguments());
    }

    private List<ServiceEntity> shop() {
        return services.findByOwnerOrderByDisplayOrderAsc(owner).stream()
                .filter(s -> s.getIngestKeyHash() != null).toList();
    }

    private void lastReportWas(int secondsAgo) {
        for (ServiceEntity s : shop()) {
            s.setLastCheckedAt(Instant.now().minusSeconds(secondsAgo).toString());
            services.save(s);
        }
    }

    private long justReported() {
        return shop().stream().filter(s -> Duration.between(Instant.parse(s.getLastCheckedAt()), Instant.now())
                .compareTo(Duration.ofSeconds(8)) < 0).count();
    }

    @Test
    void theFirstCopyCanStillReport() {
        lastReportWas(60);
        first.report();
        assertEquals(4, justReported());
    }

    @Test
    void theSecondCopyTakesOverWhenTheFirstStops() {
        lastReportWas(60);
        second.report();
        assertEquals(4, justReported());
    }

    @Test
    void twoCopiesDoNotReportTwice() {
        lastReportWas(10);
        List<Long> before = shop().stream().map(ServiceEntity::getCheckCount).toList();
        first.report();
        second.report();
        assertEquals(4, before.size());
        assertEquals(before, shop().stream().map(ServiceEntity::getCheckCount).toList());
    }
}
