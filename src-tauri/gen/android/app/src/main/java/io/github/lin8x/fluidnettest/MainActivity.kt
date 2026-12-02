package io.github.lin8x.fluidnettest

import android.content.Context
import android.net.wifi.WifiManager
import android.os.Bundle
import androidx.activity.enableEdgeToEdge

class MainActivity : TauriActivity() {
  // Android drops multicast packets unless an app holds this lock. Discover needs it for
  // mDNS/Bonjour and SSDP/UPnP replies. Held only while the app is in the foreground.
  private var multicast: WifiManager.MulticastLock? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    val wifi = applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
    multicast = wifi?.createMulticastLock("fluidnettest-discovery")?.apply { setReferenceCounted(false) }
  }

  override fun onResume() {
    super.onResume()
    multicast?.acquire()
  }

  override fun onPause() {
    multicast?.release()
    super.onPause()
  }
}
