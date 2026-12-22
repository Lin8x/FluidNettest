const COMMANDS: &[&str] = &[
    "install_source",
    "signing_cert",
    "install_apk",
    "schedule_background",
    "network_info",
    // Packet capture through the VPN slot.
    "vpn_start",
    "vpn_stop",
    // The radios: Wi-Fi survey, Bluetooth, Cellular and NFC tools.
    "wifi_scan",
    "cell_info",
    "bt_scan",
    "nfc_read",
    "nfc_stop",
    // Location access, only for the Wi-Fi network's name.
    "check_permissions",
    "request_permissions",
    // addPluginListener (background wake-ups) goes through these.
    "register_listener",
    "remove_listener",
];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .ios_path("ios")
        .build();
}
