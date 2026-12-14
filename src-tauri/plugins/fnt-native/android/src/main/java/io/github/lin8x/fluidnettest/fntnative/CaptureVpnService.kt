package io.github.lin8x.fluidnettest.fntnative

import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.VpnService
import android.os.Build

/**
 * Packet capture without root: Android's VPN slot. Every other app's traffic goes into a TUN
 * device whose file descriptor is handed to the Rust engine (fnt-core capture::tunnel), which
 * records each packet and forwards it over ordinary sockets. FluidNettest itself is left out of
 * the VPN, so its forwarding sockets go straight to the network and can't loop.
 *
 * Rust owns the descriptor: closing it (Stop) ends the tunnel, then [ACTION_STOP] stops this service.
 */
class CaptureVpnService : VpnService() {
    companion object {
        const val ACTION_START = "io.github.lin8x.fluidnettest.capture.START"
        const val ACTION_STOP = "io.github.lin8x.fluidnettest.capture.STOP"
        /** Called once with the tunnel's descriptor, or with an error. */
        @Volatile var pending: ((Int?, String?) -> Unit)? = null
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }
        val done = pending
        pending = null
        try {
            val dns = underlyingDns()
            val b = Builder()
                .setSession("FluidNettest capture")
                .setMtu(1500)
                .addAddress("10.111.222.2", 32)
                .addRoute("0.0.0.0", 0)
            try {
                b.addAddress("fd00:111:222::2", 128).addRoute("::", 0)
            } catch (_: Exception) {
                // No IPv6 on this phone: IPv4 only.
            }
            // Keep using the network's own DNS servers, so lookups look the same as without capture.
            // With none known, Cloudflare's resolver (the one the app already uses for the public IP).
            (dns.ifEmpty { listOf("1.1.1.1") }).forEach { b.addDnsServer(it) }
            b.addDisallowedApplication(packageName)
            if (Build.VERSION.SDK_INT >= 29) b.setMetered(false)
            val pfd = b.establish() ?: throw IllegalStateException("Android didn't start the capture. Another VPN app may have taken the slot.")
            done?.invoke(pfd.detachFd(), null)
        } catch (e: Exception) {
            done?.invoke(null, e.message ?: "The capture couldn't start.")
            stopSelf()
        }
        return START_NOT_STICKY
    }

    /** Another VPN took over, or the user turned it off in Settings: Rust sees the tunnel close. */
    override fun onRevoke() {
        stopSelf()
    }

    private fun underlyingDns(): List<String> {
        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val net = cm.activeNetwork ?: return emptyList()
        val lp = cm.getLinkProperties(net) ?: return emptyList()
        return lp.dnsServers.mapNotNull { it.hostAddress?.substringBefore('%') }
    }
}
