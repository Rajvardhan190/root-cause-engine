package com.rootcause.server.demo;

import com.rootcause.server.catalog.ServiceRepository;
import com.rootcause.server.incidents.IncidentRepository;
import com.rootcause.server.statuspage.StatusPageRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.config.AutowireCapableBeanFactory;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;

import java.lang.reflect.Constructor;
import java.lang.reflect.Parameter;
import java.lang.reflect.Proxy;
import java.util.Arrays;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** If adding the sample shop fails halfway, nothing of it stays, so the next start can add it again. */
@SpringBootTest
class SampleDataInterruptedIntegrationTest {

    @Autowired
    private ApplicationContext context;
    @Autowired
    private ServiceRepository services;
    @Autowired
    private IncidentRepository incidents;

    /** The status page is added last, so failing there means everything else was already written. */
    private SampleData failingAtTheEnd() throws Exception {
        StatusPageRepository broken = (StatusPageRepository) Proxy.newProxyInstance(getClass().getClassLoader(),
                new Class<?>[]{StatusPageRepository.class}, (proxy, method, args) -> {
                    throw new IllegalStateException("stopped halfway");
                });
        AutowireCapableBeanFactory beans = context.getAutowireCapableBeanFactory();
        Constructor<?> constructor = SampleData.class.getConstructors()[0];
        Object[] args = Arrays.stream(constructor.getParameters()).map(Parameter::getType)
                .map(t -> t == boolean.class ? (Object) true
                        : t == StatusPageRepository.class ? broken : beans.getBean(t)).toArray();
        return (SampleData) constructor.newInstance(args);
    }

    @Test
    void nothingStaysAfterAnInterruptedStart() throws Exception {
        String owner = "zz-sample-" + UUID.randomUUID() + "@test.local";
        String prefix = SampleData.prefix(owner);
        try {
            SampleData sample = failingAtTheEnd();
            Exception stopped = assertThrows(IllegalStateException.class, () -> sample.addFor(owner));
            assertEquals("stopped halfway", stopped.getMessage());
            assertFalse(sample.hasSample(owner));
            assertEquals(0, services.findByOwnerOrderByDisplayOrderAsc(owner).size());
            assertEquals(0, incidents.findAll().stream()
                    .filter(i -> i.getServiceId() != null && i.getServiceId().startsWith(prefix)).count());
        } finally {
            // Only has something to delete when the test fails.
            if (!services.findByOwnerOrderByDisplayOrderAsc(owner).isEmpty()) {
                context.getBean(SampleData.class).removeFor(owner);
            }
        }
    }
}
