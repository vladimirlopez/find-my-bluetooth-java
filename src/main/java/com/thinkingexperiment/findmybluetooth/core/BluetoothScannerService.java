package com.thinkingexperiment.findmybluetooth.core;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class BluetoothScannerService {

    private static final Pattern BATTERY_PATTERN = Pattern.compile("(\\d{1,3})%");
    private final ObjectMapper objectMapper;

    public BluetoothScannerService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public BluetoothSnapshotResponse scanDevices() {
        String os = System.getProperty("os.name", "unknown").toLowerCase(Locale.ROOT);
        if (os.contains("mac")) {
            return scanMacOsDevices();
        }

        return new BluetoothSnapshotResponse(
                "unsupported",
                Instant.now().toEpochMilli(),
                List.of(),
                "Unsupported OS for this starter build. macOS is implemented."
        );
    }

    private BluetoothSnapshotResponse scanMacOsDevices() {
        long scannedAt = Instant.now().toEpochMilli();
        ProcessBuilder builder = new ProcessBuilder("system_profiler", "SPBluetoothDataType", "-json");
        builder.redirectErrorStream(true);

        try {
            Process process = builder.start();
            String output = readProcessOutput(process);
            int exitCode = process.waitFor();

            if (exitCode != 0) {
                return new BluetoothSnapshotResponse(
                        "macos-system-profiler",
                        scannedAt,
                        List.of(),
                        "Bluetooth scan command failed with code " + exitCode
                );
            }

            JsonNode root = objectMapper.readTree(output);
            List<BluetoothDeviceSnapshot> devices = extractMacOsDevices(root, scannedAt);
            devices.sort(Comparator.comparing(BluetoothDeviceSnapshot::connected).reversed()
                    .thenComparing(d -> d.rssi() == null ? Integer.MIN_VALUE : d.rssi(), Comparator.reverseOrder())
                    .thenComparing(BluetoothDeviceSnapshot::name, Comparator.nullsLast(String::compareToIgnoreCase)));

            return new BluetoothSnapshotResponse(
                    "macos-system-profiler",
                    scannedAt,
                    devices,
                    "RSSI appears only for devices currently detectable by scan."
            );
        } catch (Exception ex) {
            return new BluetoothSnapshotResponse(
                    "macos-system-profiler",
                    scannedAt,
                    List.of(),
                    "Scan failed: " + ex.getMessage()
            );
        }
    }

    private List<BluetoothDeviceSnapshot> extractMacOsDevices(JsonNode root, long seenAt) {
        List<BluetoothDeviceSnapshot> devices = new ArrayList<>();
        JsonNode bluetoothData = root.path("SPBluetoothDataType");
        if (!bluetoothData.isArray() || bluetoothData.isEmpty()) {
            return devices;
        }

        JsonNode controller = bluetoothData.get(0);
        parseDeviceBucket(devices, controller.path("device_connected"), true, seenAt);
        parseDeviceBucket(devices, controller.path("device_not_connected"), false, seenAt);
        return devices;
    }

    private void parseDeviceBucket(List<BluetoothDeviceSnapshot> devices, JsonNode bucket, boolean connected, long seenAt) {
        if (!bucket.isArray()) {
            return;
        }

        for (JsonNode wrapper : bucket) {
            wrapper.fields().forEachRemaining(entry -> {
                String name = entry.getKey();
                JsonNode details = entry.getValue();
                String address = textOrNull(details, "device_address");
                String type = textOrNull(details, "device_minorType");
                Integer rssi = intOrNull(details, "device_rssi");
                Integer battery = parseBatteryPercent(textOrNull(details, "device_batteryLevelMain"));

                devices.add(new BluetoothDeviceSnapshot(
                        name,
                        address,
                        connected,
                        type,
                        rssi,
                        battery,
                        proximityFromRssi(rssi, connected),
                        seenAt
                ));
            });
        }
    }

    private String readProcessOutput(Process process) throws IOException {
        StringBuilder sb = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(process.getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                sb.append(line).append('\n');
            }
        }
        return sb.toString();
    }

    private String proximityFromRssi(Integer rssi, boolean connected) {
        if (rssi == null) {
            return connected ? "Connected" : "Unknown";
        }
        if (rssi >= -55) {
            return "Very close";
        }
        if (rssi >= -67) {
            return "Close";
        }
        if (rssi >= -78) {
            return "Nearby";
        }
        if (rssi >= -90) {
            return "Far";
        }
        return "Very far";
    }

    private String textOrNull(JsonNode node, String field) {
        JsonNode value = node.path(field);
        if (value.isMissingNode() || value.isNull()) {
            return null;
        }
        String raw = value.asText();
        return raw == null || raw.isBlank() ? null : raw;
    }

    private Integer intOrNull(JsonNode node, String field) {
        return Optional.ofNullable(textOrNull(node, field))
                .map(raw -> {
                    try {
                        return Integer.parseInt(raw.trim());
                    } catch (NumberFormatException ex) {
                        return null;
                    }
                })
                .orElse(null);
    }

    private Integer parseBatteryPercent(String batteryText) {
        if (batteryText == null) {
            return null;
        }
        Matcher matcher = BATTERY_PATTERN.matcher(batteryText);
        if (!matcher.find()) {
            return null;
        }
        try {
            return Integer.parseInt(matcher.group(1));
        } catch (NumberFormatException ex) {
            return null;
        }
    }
}
