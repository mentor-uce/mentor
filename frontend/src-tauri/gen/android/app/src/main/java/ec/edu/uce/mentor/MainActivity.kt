package ec.edu.uce.mentor

import android.os.Bundle
import androidx.activity.enableEdgeToEdge
import androidx.core.view.WindowCompat

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    // Light status bar icons over the Noche band (MEN-65).
    WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightStatusBars = false
  }
}
