package io.github.lin8x.fluidnettest.fntnative

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.bluetooth.BluetoothManager
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanResult
import android.bluetooth.le.ScanSettings
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.net.wifi.WifiManager
import android.nfc.NdefRecord
import android.nfc.NfcAdapter
import android.nfc.Tag
import android.nfc.tech.Ndef
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.telephony.CellInfo
import android.telephony.CellInfoCdma
import android.telephony.CellInfoGsm
import android.telephony.CellInfoLte
import android.telephony.CellInfoNr
import android.telephony.CellInfoWcdma
import android.telephony.CellIdentityNr
import android.telephony.CellSignalStrengthNr
import android.telephony.TelephonyManager
import androidx.annotation.RequiresApi
import androidx.core.content.ContextCompat
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import org.json.JSONArray
import java.util.concurrent.atomic.AtomicBoolean

/**
 * The phone's radios, read for the Wi-Fi, Bluetooth, Cellular and NFC tools. Each call rejects
 * with "permission:<alias>" when Android needs the user's OK first; the app then asks for it
 * (requestPermissions) and calls again.
 */
object Radios {
    private val main = Handler(Looper.getMainLooper())

    private fun granted(a: Activity, p: String) =
        ContextCompat.checkSelfPermission(a, p) == PackageManager.PERMISSION_GRANTED

    // ------------------------------------------------------------------ Wi-Fi

    /** Nearby access points. Android allows four scans every two minutes; past that it hands back the last results. */
    fun wifiScan(a: Activity, invoke: Invoke) {
        if (!granted(a, Manifest.permission.ACCESS_FINE_LOCATION)) {
            invoke.reject("permission:location")
            return
        }
        val wm = a.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
        if (!wm.isWifiEnabled) {
            invoke.reject("Wi-Fi is off. Turn it on to see nearby networks.")
            return
        }
        val done = AtomicBoolean(false)
        var receiver: BroadcastReceiver? = null
        val finish = Runnable {
            if (!done.compareAndSet(false, true)) return@Runnable
            receiver?.let { r -> try { a.applicationContext.unregisterReceiver(r) } catch (_: Exception) {} }
            try {
                invoke.resolve(wifiResults(wm))
            } catch (e: SecurityException) {
                invoke.reject("permission:location")
            }
        }
        @Suppress("DEPRECATION")
        val started = try { wm.startScan() } catch (_: Exception) { false }
        if (!started) {
            finish.run()
            return
        }
        receiver = object : BroadcastReceiver() {
            override fun onReceive(c: Context, i: Intent) = finish.run()
        }
        ContextCompat.registerReceiver(
            a.applicationContext, receiver, IntentFilter(WifiManager.SCAN_RESULTS_AVAILABLE_ACTION), ContextCompat.RECEIVER_NOT_EXPORTED,
        )
        main.postDelayed(finish, 8000)
    }

    @SuppressLint("MissingPermission")
    private fun wifiResults(wm: WifiManager): JSObject {
        @Suppress("DEPRECATION")
        val current = wm.connectionInfo?.bssid?.lowercase()
        val list = JSONArray()
        for (r in wm.scanResults) {
            val o = JSObject()
            @Suppress("DEPRECATION")
            val ssid = if (Build.VERSION.SDK_INT >= 33) (r.wifiSsid?.toString() ?: "").trim('"') else (r.SSID ?: "")
            o.put("ssid", ssid)
            o.put("bssid", r.BSSID ?: "")
            o.put("level", r.level)
            o.put("frequency", r.frequency)
            o.put("capabilities", r.capabilities ?: "")
            if (Build.VERSION.SDK_INT >= 23) {
                o.put("width", when (r.channelWidth) { 0 -> 20; 1 -> 40; 2 -> 80; 3, 4 -> 160; 5 -> 320; else -> 0 })
            }
            if (Build.VERSION.SDK_INT >= 30) o.put("standard", r.wifiStandard)
            o.put("connected", current != null && r.BSSID?.lowercase() == current)
            list.put(o)
        }
        return JSObject().put("networks", list)
    }

    // ------------------------------------------------------------------ Cellular

    /** Every cell the phone hears, with the one it uses marked. */
    @SuppressLint("MissingPermission")
    fun cellInfo(a: Activity, invoke: Invoke) {
        if (!granted(a, Manifest.permission.ACCESS_FINE_LOCATION)) {
            invoke.reject("permission:location")
            return
        }
        val tm = a.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager
        if (tm == null) {
            invoke.reject("This device has no cellular radio.")
            return
        }
        try {
            val list = JSONArray()
            for (c in tm.allCellInfo ?: emptyList()) cell(c)?.let { list.put(it) }
            invoke.resolve(
                JSObject()
                    .put("operator", tm.networkOperatorName ?: "")
                    .put("country", tm.networkCountryIso ?: "")
                    .put("sim", tm.simOperatorName ?: "")
                    .put("cells", list),
            )
        } catch (e: SecurityException) {
            invoke.reject("permission:location")
        }
    }

    private fun cell(c: CellInfo): JSObject? {
        val o = JSObject().put("registered", c.isRegistered)
        if (Build.VERSION.SDK_INT >= 29 && c is CellInfoNr) return nr(c, o)
        when (c) {
            is CellInfoLte -> {
                val id = c.cellIdentity
                val s = c.cellSignalStrength
                o.put("type", "LTE").put("dbm", s.dbm).put("level", s.level)
                    .put("pci", id.pci).put("tac", id.tac).put("ci", id.ci).put("earfcn", id.earfcn)
                if (Build.VERSION.SDK_INT >= 26) o.put("rsrp", s.rsrp).put("rsrq", s.rsrq).put("snr", s.rssnr)
                if (Build.VERSION.SDK_INT >= 30) o.put("bands", JSONArray(id.bands.toList()))
                if (Build.VERSION.SDK_INT >= 28) o.put("mcc", id.mccString ?: "").put("mnc", id.mncString ?: "")
            }
            is CellInfoWcdma -> {
                val id = c.cellIdentity
                o.put("type", "3G").put("dbm", c.cellSignalStrength.dbm).put("level", c.cellSignalStrength.level)
                    .put("ci", id.cid).put("tac", id.lac).put("pci", id.psc)
                if (Build.VERSION.SDK_INT >= 24) o.put("earfcn", id.uarfcn)
            }
            is CellInfoGsm -> {
                val id = c.cellIdentity
                o.put("type", "2G").put("dbm", c.cellSignalStrength.dbm).put("level", c.cellSignalStrength.level)
                    .put("ci", id.cid).put("tac", id.lac)
                if (Build.VERSION.SDK_INT >= 24) o.put("earfcn", id.arfcn)
            }
            is CellInfoCdma -> o.put("type", "CDMA").put("dbm", c.cellSignalStrength.dbm).put("level", c.cellSignalStrength.level)
            else -> return null
        }
        return o
    }

    @RequiresApi(29)
    private fun nr(c: CellInfoNr, o: JSObject): JSObject {
        val id = c.cellIdentity as CellIdentityNr
        val s = c.cellSignalStrength as CellSignalStrengthNr
        o.put("type", "5G").put("dbm", s.dbm).put("level", s.level)
            .put("pci", id.pci).put("tac", id.tac).put("ci", id.nci).put("earfcn", id.nrarfcn)
            .put("rsrp", s.ssRsrp).put("rsrq", s.ssRsrq).put("snr", s.ssSinr)
            .put("mcc", id.mccString ?: "").put("mnc", id.mncString ?: "")
        if (Build.VERSION.SDK_INT >= 30) o.put("bands", JSONArray(id.bands.toList()))
        return o
    }

    // ------------------------------------------------------------------ Bluetooth

    /** Bluetooth LE devices advertising nearby, for `seconds`. */
    @SuppressLint("MissingPermission")
    fun btScan(a: Activity, seconds: Int, invoke: Invoke) {
        if (Build.VERSION.SDK_INT >= 31) {
            if (!granted(a, Manifest.permission.BLUETOOTH_SCAN)) {
                invoke.reject("permission:bluetooth")
                return
            }
        } else if (!granted(a, Manifest.permission.ACCESS_FINE_LOCATION)) {
            invoke.reject("permission:location")
            return
        }
        val adapter = (a.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager)?.adapter
        if (adapter == null) {
            invoke.reject("This device has no Bluetooth.")
            return
        }
        if (!adapter.isEnabled) {
            invoke.reject("Bluetooth is off. Turn it on to scan.")
            return
        }
        val scanner = adapter.bluetoothLeScanner
        if (scanner == null) {
            invoke.reject("Bluetooth isn't ready yet. Try again in a moment.")
            return
        }
        val found = LinkedHashMap<String, JSObject>()
        val cb = object : ScanCallback() {
            override fun onScanResult(type: Int, r: ScanResult) {
                synchronized(found) { found[r.device.address] = btDevice(r) }
            }
            override fun onBatchScanResults(results: MutableList<ScanResult>) {
                synchronized(found) { for (r in results) found[r.device.address] = btDevice(r) }
            }
        }
        val settings = ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build()
        try {
            scanner.startScan(null, settings, cb)
        } catch (e: SecurityException) {
            invoke.reject(if (Build.VERSION.SDK_INT >= 31) "permission:bluetooth" else "permission:location")
            return
        }
        main.postDelayed({
            try { scanner.stopScan(cb) } catch (_: Exception) {}
            val list = JSONArray()
            synchronized(found) { found.values.forEach { list.put(it) } }
            invoke.resolve(JSObject().put("devices", list))
        }, seconds.coerceIn(3, 30) * 1000L)
    }

    @SuppressLint("MissingPermission")
    private fun btDevice(r: ScanResult): JSObject {
        val rec = r.scanRecord
        val companies = JSONArray()
        val kinds = JSONArray()
        rec?.manufacturerSpecificData?.let { m ->
            for (i in 0 until m.size()) {
                companies.put(m.keyAt(i))
                m.valueAt(i)?.firstOrNull()?.let { kinds.put(it.toInt() and 0xff) }
            }
        }
        val services = JSONArray()
        val add = { u: String -> val s = u.lowercase(); if (s.endsWith("-0000-1000-8000-00805f9b34fb")) services.put(s.substring(4, 8)) }
        rec?.serviceUuids?.forEach { add(it.uuid.toString()) }
        rec?.serviceData?.keys?.forEach { add(it.uuid.toString()) }
        return JSObject()
            .put("address", r.device.address.lowercase())
            .put("name", rec?.deviceName ?: "")
            .put("rssi", r.rssi)
            .put("companies", companies)
            .put("kinds", kinds)
            .put("services", services)
    }

    // ------------------------------------------------------------------ NFC

    private var nfcPending: Invoke? = null

    /** Waits up to 30 seconds for a tag held to the phone, and reads what it holds. */
    fun nfcRead(a: Activity, invoke: Invoke) {
        val nfc = NfcAdapter.getDefaultAdapter(a)
        if (nfc == null) {
            invoke.reject("This device has no NFC.")
            return
        }
        if (!nfc.isEnabled) {
            invoke.reject("NFC is off. Turn it on in Settings > Connected devices.")
            return
        }
        nfcPending?.reject("Cancelled")
        nfcPending = invoke
        val done = AtomicBoolean(false)
        val flags = NfcAdapter.FLAG_READER_NFC_A or NfcAdapter.FLAG_READER_NFC_B or NfcAdapter.FLAG_READER_NFC_F or NfcAdapter.FLAG_READER_NFC_V
        nfc.enableReaderMode(a, { tag ->
            if (done.compareAndSet(false, true)) {
                val o = try { readTag(tag) } catch (e: Exception) { JSObject().put("error", e.message ?: "") }
                a.runOnUiThread { try { nfc.disableReaderMode(a) } catch (_: Exception) {} }
                if (nfcPending === invoke) nfcPending = null
                invoke.resolve(o)
            }
        }, flags, null)
        main.postDelayed({
            if (done.compareAndSet(false, true)) {
                try { nfc.disableReaderMode(a) } catch (_: Exception) {}
                if (nfcPending === invoke) nfcPending = null
                invoke.reject("No tag was held to the phone.")
            }
        }, 30_000)
    }

    fun nfcStop(a: Activity) {
        try { NfcAdapter.getDefaultAdapter(a)?.disableReaderMode(a) } catch (_: Exception) {}
        nfcPending?.reject("Cancelled")
        nfcPending = null
    }

    private fun hex(b: ByteArray?) = b?.joinToString(":") { "%02X".format(it) } ?: ""

    private fun readTag(tag: Tag): JSObject {
        val o = JSObject()
            .put("id", hex(tag.id))
            .put("techs", JSONArray(tag.techList.map { it.substringAfterLast('.') }))
        val ndef = Ndef.get(tag) ?: return o
        try {
            ndef.connect()
            o.put("type", ndef.type ?: "").put("size", ndef.maxSize).put("writable", ndef.isWritable)
            val records = JSONArray()
            ndef.ndefMessage?.records?.forEach { records.put(record(it)) }
            o.put("records", records)
        } finally {
            try { ndef.close() } catch (_: Exception) {}
        }
        return o
    }

    private val URI_PREFIX = arrayOf(
        "", "http://www.", "https://www.", "http://", "https://", "tel:", "mailto:", "ftp://anonymous:anonymous@", "ftp://ftp.",
        "ftps://", "sftp://", "smb://", "nfs://", "ftp://", "dav://", "news:", "telnet://", "imap:", "rtsp://", "urn:", "pop:",
        "sip:", "sips:", "tftp:", "btspp://", "btl2cap://", "btgoep://", "tcpobex://", "irdaobex://", "file://", "urn:epc:id:",
        "urn:epc:tag:", "urn:epc:pat:", "urn:epc:raw:", "urn:epc:", "urn:nfc:",
    )

    private fun record(r: NdefRecord): JSObject {
        val type = String(r.type, Charsets.US_ASCII)
        val p = r.payload ?: ByteArray(0)
        val o = JSObject().put("tnf", r.tnf.toInt()).put("type", type)
        when {
            r.tnf == NdefRecord.TNF_WELL_KNOWN && type == "T" && p.isNotEmpty() -> {
                val lang = p[0].toInt() and 0x3f
                val utf16 = (p[0].toInt() and 0x80) != 0
                o.put("kind", "Text").put("lang", String(p, 1, lang, Charsets.US_ASCII))
                    .put("text", String(p, 1 + lang, p.size - 1 - lang, if (utf16) Charsets.UTF_16 else Charsets.UTF_8))
            }
            r.tnf == NdefRecord.TNF_WELL_KNOWN && type == "U" && p.isNotEmpty() -> {
                val pre = URI_PREFIX.getOrElse(p[0].toInt() and 0xff) { "" }
                o.put("kind", "Link").put("text", pre + String(p, 1, p.size - 1, Charsets.UTF_8))
            }
            r.tnf == NdefRecord.TNF_MIME_MEDIA -> {
                o.put("kind", type)
                val printable = p.all { it >= 9 && it < 127 }
                o.put("text", if (printable) String(p, Charsets.UTF_8) else hex(p.take(64).toByteArray()))
            }
            else -> o.put("kind", "Data").put("text", hex(p.take(64).toByteArray()))
        }
        return o
    }
}
