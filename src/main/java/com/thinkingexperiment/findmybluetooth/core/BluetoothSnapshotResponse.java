package com.thinkingexperiment.findmybluetooth.core;

import java.util.List;

public record BluetoothSnapshotResponse(
        String source,
        long scannedAtEpochMs,
        List<BluetoothDeviceSnapshot> devices,
        String note
) {
}
