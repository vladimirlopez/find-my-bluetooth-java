package com.thinkingexperiment.findmybluetooth.core;

public record BluetoothDeviceSnapshot(
        String name,
        String address,
        boolean connected,
        String type,
        Integer rssi,
        Integer batteryPercent,
        String proximity,
        long seenAtEpochMs
) {
}
