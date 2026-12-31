package com.rootcause.server.demo;

import com.rootcause.server.diagnosis.Diagnosis;
import com.rootcause.server.diagnosis.DiagnosisService;
import com.rootcause.server.incidents.IncidentEntity;
import com.rootcause.server.incidents.IncidentRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.config.AutowireCapableBeanFactory;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.transaction.annotation.Transactional;

import java.lang.reflect.Constructor;
import java.lang.reflect.Parameter;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** A brand-new account's sample outages can all be explained, starting with the database one. */
@SpringBootTest
@Transactional
class SampleDataHistoryIntegrationTest {

    @Autowired
    private ApplicationContext context;
    @Autowired
    private IncidentRepository incidents;
    @Autowired
    private DiagnosisService diagnosis;

    /** Sample data is switched off in tests, so make a switched-on one that only this test uses. */
    private SampleData switchedOn() throws Exception {
        AutowireCapableBeanFactory beans = context.getAutowireCapableBeanFactory();
        Constructor<?> constructor = SampleData.class.getConstructors()[0];
        Object[] args = Arrays.stream(constructor.getParameters()).map(Parameter::getType)
                .map(t -> t == boolean.class ? (Object) true : beans.getBean(t)).toArray();
        return (SampleData) constructor.newInstance(args);
    }

    @Test
    void everyPastOutageHasACause() throws Exception {
        String owner = "zz-sample-" + UUID.randomUUID() + "@test.local";
        switchedOn().addFor(owner);

        List<IncidentEntity> past = incidents.findAll().stream()
                .filter(i -> i.getServiceId() != null && i.getServiceId().startsWith(SampleData.prefix(owner)))
                .sorted(Comparator.comparingInt(IncidentEntity::getDisplayOrder)).toList();
        List<Diagnosis> answers = past.stream().map(i -> diagnosis.forIncident(i.getId()).orElseThrow()).toList();

        assertEquals(List.of("Likely cause: Orders database", "Likely cause: Checkout API itself",
                "Likely cause: Acme Shop website itself"), answers.stream().map(Diagnosis::headline).toList());
        assertTrue(answers.get(0).summary().contains("Orders database failed first"), answers.get(0).summary());
        assertEquals("Checkout API", answers.get(0).affected().get(0).serviceName());
        assertTrue(answers.stream().allMatch(d -> "found".equals(d.state())));
    }
}
