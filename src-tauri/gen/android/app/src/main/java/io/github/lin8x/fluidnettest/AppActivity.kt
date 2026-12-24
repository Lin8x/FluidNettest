package io.github.lin8x.fluidnettest

import android.content.Context
import android.net.wifi.WifiManager
import android.os.Bundle
import android.view.View
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

// ".MainActivity" is the default launcher alias in the manifest, so home screen icons from before
// 0.7 keep working. The other aliases are the alternate icons.
class AppActivity : TauriActivity() {
  // Android drops multicast packets unless an app holds this lock. Discover needs it for
  // mDNS/Bonjour and SSDP/UPnP replies. Held only while the app is in the foreground.
  private var multicast: WifiManager.MulticastLock? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    // Keep the app clear of the status bar, navigation bar, notch and keyboard. Most Android
    // WebViews report 0 for CSS env(safe-area-inset-*), so the padding is applied here instead.
    findViewById<View>(android.R.id.content)?.let { root ->
      ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
        val bars = insets.getInsets(
          WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime()
        )
        v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
        WindowInsetsCompat.CONSUMED
      }
    }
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
