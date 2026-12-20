package app.aurelia.shield

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.google.android.material.button.MaterialButton

class ShieldLockActivity : AppCompatActivity() {

    companion object {
        private const val EXTRA_APP_LABEL = "extra_app_label"
        private const val EXTRA_FEED_ONLY = "extra_feed_only"
        private const val EXTRA_PACKAGE_NAME = "extra_package_name"

        fun launch(context: Context, packageName: String, label: String, feedOnly: Boolean) {
            val intent = Intent(context, ShieldLockActivity::class.java).apply {
                addFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK or
                        Intent.FLAG_ACTIVITY_CLEAR_TOP or
                        Intent.FLAG_ACTIVITY_SINGLE_TOP
                )
                putExtra(EXTRA_PACKAGE_NAME, packageName)
                putExtra(EXTRA_APP_LABEL, label)
                putExtra(EXTRA_FEED_ONLY, feedOnly)
            }
            runCatching { context.startActivity(intent) }
        }
    }

    private val handler = Handler(Looper.getMainLooper())
    private lateinit var countdownView: TextView
    private lateinit var subtitleView: TextView
    private var appLabel: String = "App"
    private var feedOnly: Boolean = false

    private val ticker = object : Runnable {
        override fun run() {
            updateTimerUi()
            handler.postDelayed(this, 1000L)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)

        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                goHomeScreen()
            }
        })

        appLabel = intent.getStringExtra(EXTRA_APP_LABEL) ?: "App"
        feedOnly = intent.getBooleanExtra(EXTRA_FEED_ONLY, false)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.parseColor("#0F1115"))
            val pad = (28 * resources.displayMetrics.density).toInt()
            setPadding(pad, pad, pad, pad)
        }

        val lockPad = (28 * resources.displayMetrics.density).toInt()
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            view.setPadding(
                lockPad + bars.left,
                lockPad + bars.top,
                lockPad + bars.right,
                lockPad + bars.bottom
            )
            insets
        }

        val eyebrow = TextView(this).apply {
            text = "AURELIA DISTRACTION SHIELD"
            setTextColor(Color.parseColor("#D69E66"))
            textSize = 11f
            letterSpacing = 0.16f
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
        }

        val title = TextView(this).apply {
            text = if (feedOnly) {
                "$appLabel Feed Shielded"
            } else {
                "$appLabel is Paused"
            }
            setTextColor(Color.parseColor("#FAF8F5"))
            textSize = 28f
            typeface = Typeface.SERIF
            gravity = Gravity.CENTER
            val top = (14 * resources.displayMetrics.density).toInt()
            setPadding(0, top, 0, 0)
        }

        subtitleView = TextView(this).apply {
            text = if (feedOnly) {
                "Short-form distraction feed is locked. Messages and search remain usable."
            } else {
                "You locked $appLabel to protect your focus session."
            }
            setTextColor(Color.parseColor("#C3BDB4"))
            textSize = 14f
            gravity = Gravity.CENTER
            val padV = (12 * resources.displayMetrics.density).toInt()
            setPadding(0, padV, 0, padV)
        }

        countdownView = TextView(this).apply {
            setTextColor(Color.parseColor("#F3CB9D"))
            textSize = 18f
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            val padV = (14 * resources.displayMetrics.density).toInt()
            setPadding(0, padV, 0, padV)
        }

        val homeBtn = MaterialButton(this).apply {
            text = if (feedOnly) "Return to Safe Home" else "Go to Phone Home"
            setBackgroundColor(Color.parseColor("#C26A4A"))
            setTextColor(Color.WHITE)
            cornerRadius = (16 * resources.displayMetrics.density).toInt()
            setOnClickListener { goHomeScreen() }
        }

        val aureliaBtn = MaterialButton(
            this,
            null,
            com.google.android.material.R.attr.materialButtonOutlinedStyle
        ).apply {
            text = "Open Aurelia Focus Space"
            setTextColor(Color.parseColor("#FAF8F5"))
            cornerRadius = (16 * resources.displayMetrics.density).toInt()
            setOnClickListener {
                startActivity(
                    Intent(this@ShieldLockActivity, MainActivity::class.java).apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
                    }
                )
                finish()
            }
        }

        root.addView(eyebrow)
        root.addView(title)
        root.addView(subtitleView)
        root.addView(countdownView)
        root.addView(homeBtn)
        root.addView(aureliaBtn)

        setContentView(root)
        updateTimerUi()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        appLabel = intent.getStringExtra(EXTRA_APP_LABEL) ?: appLabel
        feedOnly = intent.getBooleanExtra(EXTRA_FEED_ONLY, false)
        updateTimerUi()
    }

    override fun onResume() {
        super.onResume()
        handler.post(ticker)
    }

    override fun onPause() {
        handler.removeCallbacks(ticker)
        super.onPause()
    }

    private fun updateTimerUi() {
        val endsAt = ShieldStorage.getStrictEndsAtMs(this)
        if (endsAt > System.currentTimeMillis()) {
            val totalSec = ((endsAt - System.currentTimeMillis()) / 1000L).coerceAtLeast(0L)
            val hrs = totalSec / 3600L
            val mins = (totalSec % 3600L) / 60L
            val secs = totalSec % 60L
            val formatted = if (hrs > 0L) {
                String.format("%d:%02d:%02d", hrs, mins, secs)
            } else {
                String.format("%02d:%02d", mins, secs)
            }
            countdownView.text = "Strict Lock Active · $formatted left"
        } else {
            val pkg = intent.getStringExtra(EXTRA_PACKAGE_NAME) ?: ""
            if (pkg.isNotEmpty() && ShieldStorage.getEffectiveBlockForPackage(this, pkg) == null) {
                finish()
                return
            }
            countdownView.text = "Shield Active · Unlock inside Aurelia when ready"
        }
    }

    private fun goHomeScreen() {
        val homeIntent = Intent(Intent.ACTION_MAIN).apply {
            addCategory(Intent.CATEGORY_HOME)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        startActivity(homeIntent)
        finish()
    }
}
