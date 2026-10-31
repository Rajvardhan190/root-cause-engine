package com.rootcause.server.alerts;

/** An alert could not be delivered. The message is plain English and never contains a secret. */
public class AlertDeliveryException extends RuntimeException {

    public AlertDeliveryException(String message) {
        super(message);
    }
}
