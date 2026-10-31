package com.rootcause.server.cleanup;

import com.rootcause.server.alerts.AlertChannelEntity;
import com.rootcause.server.alerts.AlertChannelRepository;
import com.rootcause.server.catalog.ServiceEntity;
import com.rootcause.server.catalog.ServiceRepository;
import com.rootcause.server.security.Tenancy;
import com.rootcause.server.statuspage.StatusPageRepository;
import com.rootcause.server.user.User;
import com.rootcause.server.user.UserRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Deletes an account and everything in its private workspace: services and
 * their history, incidents, logs and traces, alert channels and status pages.
 * Used both when a person deletes their own account and from the admin console.
 */
@Component
public class AccountDeletion {

    private final UserRepository users;
    private final ServiceRepository services;
    private final ServiceDataCleaner dataCleaner;
    private final AlertChannelRepository channels;
    private final StatusPageRepository pages;

    public AccountDeletion(UserRepository users, ServiceRepository services, ServiceDataCleaner dataCleaner,
                           AlertChannelRepository channels, StatusPageRepository pages) {
        this.users = users;
        this.services = services;
        this.dataCleaner = dataCleaner;
        this.channels = channels;
        this.pages = pages;
    }

    /** Returns how many services were deleted with the account. */
    @Transactional
    public int delete(User user) {
        String owner = Tenancy.normalize(user.getEmail());
        List<ServiceEntity> owned = services.findByOwnerOrderByDisplayOrderAsc(owner);
        for (ServiceEntity s : owned) {
            services.delete(s);
            dataCleaner.deleteAllFor(s.getId());
        }
        for (AlertChannelEntity c : channels.findAll()) {
            if (owner.equalsIgnoreCase(c.getCreatedBy())) {
                channels.delete(c);
            }
        }
        pages.findAll().stream().filter(p -> owner.equals(p.getOwner())).forEach(pages::delete);
        users.findById(user.getId()).ifPresent(users::delete);
        return owned.size();
    }
}
