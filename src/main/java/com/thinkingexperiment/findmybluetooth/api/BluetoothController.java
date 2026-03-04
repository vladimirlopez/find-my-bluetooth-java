package com.thinkingexperiment.findmybluetooth.api;

import com.thinkingexperiment.findmybluetooth.core.BluetoothDeviceSnapshot;
import com.thinkingexperiment.findmybluetooth.core.BluetoothScannerService;
import com.thinkingexperiment.findmybluetooth.core.BluetoothSnapshotResponse;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Locale;

@RestController
@RequestMapping("/api/bluetooth")
public class BluetoothController {

    private final BluetoothScannerService scannerService;

    public BluetoothController(BluetoothScannerService scannerService) {
        this.scannerService = scannerService;
    }

    @GetMapping("/scan")
    public BluetoothSnapshotResponse scan(@RequestParam(required = false) String target) {
        BluetoothSnapshotResponse snapshot = scannerService.scanDevices();
        if (!StringUtils.hasText(target)) {
            return snapshot;
        }

        String query = target.toLowerCase(Locale.ROOT);
        List<BluetoothDeviceSnapshot> filtered = snapshot.devices().stream()
                .filter(device -> containsIgnoreCase(device.name(), query)
                        || containsIgnoreCase(device.address(), query))
                .toList();

        return new BluetoothSnapshotResponse(snapshot.source(), snapshot.scannedAtEpochMs(), filtered, snapshot.note());
    }

    private boolean containsIgnoreCase(String value, String query) {
        if (value == null) {
            return false;
        }
        return value.toLowerCase(Locale.ROOT).contains(query);
    }
}
