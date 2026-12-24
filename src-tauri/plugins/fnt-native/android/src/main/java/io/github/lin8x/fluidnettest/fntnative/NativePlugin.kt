package io.github.lin8x.fluidnettest.fntnative

import android.Manifest
import android.app.Activity
import android.content.ComponentName
import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.wifi.WifiInfo
import android.net.wifi.WifiManager
import java.net.Inet4Address
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.webkit.WebView
import androidx.core.content.FileProvider
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import android.net.VpnService
import androidx.activity.result.ActivityResult
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.Permission
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.io.File
import java.security.MessageDigest
import java.util.concurrent.TimeUnit

@InvokeArg
class InstallArgs {
    lateinit var path: String
}

@InvokeArg
class IconArgs {
    lateinit var name: String
}

@InvokeArg
class BtArgs {
    var seconds: Int = 8
}

@InvokeArg
class ScheduleArgs {
    var minutes: Long = 60
    var wifiOnly: Boolean = false
    var chargingOnly: Boolean = false
}

// "location": Android only shares the Wi-Fi network's name with apps that hold location access.
// It is asked for only when the user taps "Show Wi-Fi name" (checkPermissions/requestPermissions).
@TauriPlugin(
    permissions = [
        Permission(strings = [Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION], alias = "location"),
        // Android 12+: the Bluetooth scanner tool. Older versions use location instead.
        Permission(strings = [Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT], alias = "bluetooth"),
    ],
)
class NativePlugin(private val activity: Activity) : Plugin(activity) {
    companion object {
        @Volatile var instance: NativePlugin? = null
    }

    override fun load(webView: WebView) {
        instance = this
    }

    /**
     * Starts packet capture through Android's VPN slot. The first time, Android asks the user to
     * allow it. Resolves with the tunnel's file descriptor, which the Rust engine then owns.
     */
    @Command
    fun vpnStart(invoke: Invoke) {
        val consent = VpnService.prepare(activity)
        if (consent != null) {
            startActivityForResult(invoke, consent, "vpnConsent")
            return
        }
        establishVpn(invoke)
    }

    @ActivityCallback
    private fun vpnConsent(invoke: Invoke, result: ActivityResult) {
        if (result.resultCode == Activity.RESULT_OK) establishVpn(invoke)
        else invoke.reject("Capture needs your OK to use Android's VPN slot. Nothing leaves your phone through it.")
    }

    private fun establishVpn(invoke: Invoke) {
        CaptureVpnService.pending = { fd, err ->
            if (fd != null) invoke.resolve(JSObject().put("fd", fd)) else invoke.reject(err)
        }
        activity.startService(Intent(activity, CaptureVpnService::class.java).setAction(CaptureVpnService.ACTION_START))
    }

    /** Stops the capture service once the engine has closed the tunnel. */
    @Command
    fun vpnStop(invoke: Invoke) {
        activity.startService(Intent(activity, CaptureVpnService::class.java).setAction(CaptureVpnService.ACTION_STOP))
        invoke.resolve()
    }

    /** Package name of the app store or tool that installed us ("" if installed from a file). */
    @Command
    fun installSource(invoke: Invoke) {
        val pm = activity.packageManager
        val pkg = activity.packageName
        val source = try {
            if (Build.VERSION.SDK_INT >= 30) pm.getInstallSourceInfo(pkg).installingPackageName
            else @Suppress("DEPRECATION") pm.getInstallerPackageName(pkg)
        } catch (e: Exception) {
            null
        }
        invoke.resolve(JSObject().put("source", source ?: ""))
    }

    /** SHA-256 of the certificate the installed APK is signed with. */
    @Command
    fun signingCert(invoke: Invoke) {
        try {
            val pm = activity.packageManager
            val pkg = activity.packageName
            val cert = if (Build.VERSION.SDK_INT >= 28) {
                pm.getPackageInfo(pkg, PackageManager.GET_SIGNING_CERTIFICATES).signingInfo?.apkContentsSigners?.firstOrNull()
            } else {
                @Suppress("DEPRECATION")
                pm.getPackageInfo(pkg, PackageManager.GET_SIGNATURES).signatures?.firstOrNull()
            }
            val hex = cert?.let { MessageDigest.getInstance("SHA-256").digest(it.toByteArray()).joinToString(":") { b -> "%02X".format(b) } } ?: ""
            invoke.resolve(JSObject().put("sha256", hex))
        } catch (e: Exception) {
            invoke.reject(e.message)
        }
    }

    /** Hands a verified APK to the system installer, which asks the user to confirm. */
    @Command
    fun installApk(invoke: Invoke) {
        try {
            val args = invoke.parseArgs(InstallArgs::class.java)
            val pkg = activity.packageName
            if (Build.VERSION.SDK_INT >= 26 && !activity.packageManager.canRequestPackageInstalls()) {
                val i = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$pkg"))
                activity.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                invoke.resolve(JSObject().put("status", "permission-needed"))
                return
            }
            val uri = FileProvider.getUriForFile(activity, "$pkg.fileprovider", File(args.path))
            val intent = Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            activity.startActivity(intent)
            invoke.resolve(JSObject().put("status", "started"))
        } catch (e: Exception) {
            invoke.reject(e.message)
        }
    }

    /**
     * Wakes the app periodically with WorkManager for scheduled backups, sync and update checks.
     * Android decides the exact time; the shortest interval it allows is 15 minutes.
     */
    @Command
    fun scheduleBackground(invoke: Invoke) {
        val args = invoke.parseArgs(ScheduleArgs::class.java)
        val constraints = Constraints.Builder()
            .setRequiredNetworkType(if (args.wifiOnly) NetworkType.UNMETERED else NetworkType.CONNECTED)
            .setRequiresCharging(args.chargingOnly)
            .build()
        val request = PeriodicWorkRequestBuilder<BackgroundWorker>(maxOf(15L, args.minutes), TimeUnit.MINUTES)
            .setConstraints(constraints)
            .build()
        WorkManager.getInstance(activity.applicationContext)
            .enqueueUniquePeriodicWork("fluidnettest-background", ExistingPeriodicWorkPolicy.UPDATE, request)
        invoke.resolve()
    }

    /**
     * The active network as Android sees it: since Android 10 apps can't read the routing table or
     * resolv.conf, so the gateway and DNS servers come from ConnectivityManager.
     */
    @Command
    fun networkInfo(invoke: Invoke) {
        val o = JSObject()
        try {
            val cm = activity.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            val net = if (Build.VERSION.SDK_INT >= 23) cm.activeNetwork else null
            val lp = net?.let { cm.getLinkProperties(it) }
            val caps = net?.let { cm.getNetworkCapabilities(it) }
            if (lp != null) {
                o.put("interface", lp.interfaceName ?: "")
                lp.routes.firstOrNull { it.isDefaultRoute && it.gateway is Inet4Address }?.gateway?.hostAddress?.let { o.put("gateway", it) }
                o.put("dns", org.json.JSONArray(lp.dnsServers.mapNotNull { it.hostAddress }))
                if (Build.VERSION.SDK_INT >= 28) o.put("privateDns", lp.privateDnsServerName ?: "")
                lp.linkAddresses.firstOrNull { it.address is Inet4Address }?.let {
                    o.put("address", it.address.hostAddress)
                    o.put("prefix", it.prefixLength)
                }
            }
            val kind = when {
                caps == null -> ""
                caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN) -> "vpn"
                caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "wifi"
                caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) -> "ethernet"
                caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "cellular"
                else -> "other"
            }
            o.put("kind", kind)
            if (kind == "wifi") o.put("ssid", wifiName(caps))
        } catch (e: Exception) {
            o.put("error", e.message ?: "")
        }
        invoke.resolve(o)
    }

    /** The Wi-Fi network's name, or "" when Android hides it (no location access, location off). */
    private fun wifiName(caps: NetworkCapabilities?): String {
        val info: WifiInfo? = if (Build.VERSION.SDK_INT >= 29) {
            caps?.transportInfo as? WifiInfo
        } else {
            @Suppress("DEPRECATION")
            (activity.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager)?.connectionInfo
        }
        val ssid = info?.ssid?.trim('"') ?: return ""
        return if (ssid == WifiManager.UNKNOWN_SSID.trim('"') || ssid == "<unknown ssid>") "" else ssid
    }

    /** Nearby Wi-Fi access points (the Wi-Fi survey's Nearby list and heatmap readings). */
    @Command
    fun wifiScan(invoke: Invoke) = Radios.wifiScan(activity, invoke)

    /** The cells the phone hears (Cellular tool). */
    @Command
    fun cellInfo(invoke: Invoke) = Radios.cellInfo(activity, invoke)

    /** Bluetooth LE devices nearby (Bluetooth scanner tool). */
    @Command
    fun btScan(invoke: Invoke) = Radios.btScan(activity, invoke.parseArgs(BtArgs::class.java).seconds, invoke)

    /** Reads the next NFC tag held to the phone (NFC tool). */
    @Command
    fun nfcRead(invoke: Invoke) = Radios.nfcRead(activity, invoke)

    @Command
    fun nfcStop(invoke: Invoke) {
        Radios.nfcStop(activity)
        invoke.resolve()
    }

    /**
     * Switches the launcher icon by turning on one of the manifest's launcher aliases and turning
     * off the others. The new one goes on first, so the app never disappears from the launcher.
     */
    @Command
    fun setIcon(invoke: Invoke) {
        try {
            val name = invoke.parseArgs(IconArgs::class.java).name
            val aliases = listOf("default", "dark", "light", "minimal", "ocean", "lagoon", "sunset", "violet")
            if (name !in aliases) {
                invoke.reject("There's no icon named $name")
                return
            }
            val pm = activity.packageManager
            for (a in listOf(name) + (aliases - name)) {
                val cls = if (a == "default") "MainActivity" else "Icon" + a.replaceFirstChar { it.uppercase() }
                val component = ComponentName(activity.packageName, "io.github.lin8x.fluidnettest.$cls")
                val state = if (a == name) PackageManager.COMPONENT_ENABLED_STATE_ENABLED else PackageManager.COMPONENT_ENABLED_STATE_DISABLED
                pm.setComponentEnabledSetting(component, state, PackageManager.DONT_KILL_APP)
            }
            invoke.resolve()
        } catch (e: Exception) {
            invoke.reject(e.message)
        }
    }

    fun fireBackground() {
        trigger("background", JSObject())
    }
}

/**
 * Runs due backups, sync and update checks. The work itself lives in the app's web code, so this
 * signals the app if it is still in memory; if Android has closed it, the work runs the next time
 * the app opens (it catches up missed runs).
 */
class BackgroundWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result {
        val plugin = NativePlugin.instance ?: return Result.success()
        Handler(Looper.getMainLooper()).post { plugin.fireBackground() }
        Thread.sleep(25_000) // give the app time to finish before Android may suspend it again
        return Result.success()
    }
}
