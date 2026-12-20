package app.aurelia.shield

import android.Manifest
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.os.Build
import android.os.Bundle
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.google.android.material.button.MaterialButton
import com.google.android.material.card.MaterialCardView

class PermissionsActivity : AppCompatActivity() {

    private lateinit var usageStatus: TextView
    private lateinit var overlayStatus: TextView
    private lateinit var accessStatus: TextView
    private lateinit var notifStatus: TextView
    private lateinit var doneButton: MaterialButton

    private val notifLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { refreshStatuses() }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)

        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = true
            isAppearanceLightNavigationBars = true
        }

        val scroll = ScrollView(this).apply {
            setBackgroundColor(Color.parseColor("#FAF8F5"))
        }

        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            val pad = (20 * resources.displayMetrics.density).toInt()
            setPadding(pad, pad, pad, pad)
        }

        ViewCompat.setOnApplyWindowInsetsListener(scroll) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        val header = TextView(this).apply {
            text = "Phone Shield Permissions"
            textSize = 26f
            typeface = Typeface.SERIF
            setTextColor(Color.parseColor("#231F1D"))
        }

        val subtitle = TextView(this).apply {
            text =
                "Grant these Android permissions so Aurelia can actually detect and pause Instagram, Reels, Shorts, and your chosen apps until timers complete."
            textSize = 13f
            setTextColor(Color.parseColor("#6E655E"))
            setPadding(0, 12, 0, 28)
        }

        container.addView(header)
        container.addView(subtitle)

        usageStatus = addPermissionCard(
            container,
            "1. App Usage Access",
            "Allows Aurelia to see when you open a paused app such as Instagram.",
            "Open Usage Settings"
        ) { PermissionHelper.openUsageAccessSettings(this) }

        overlayStatus = addPermissionCard(
            container,
            "2. Display Over Other Apps",
            "Lets Aurelia show the full-screen Shield Lock overlay on top of locked apps.",
            "Allow Overlay"
        ) { PermissionHelper.openOverlaySettings(this) }

        accessStatus = addPermissionCard(
            container,
            "3. Aurelia Shield Accessibility Service",
            "Detects Instagram Reels / YouTube Shorts and blocks app re-entry during strict sessions. On Android 13+, tap App Info -> ⋮ -> Allow restricted settings if grayed out.",
            "Enable Shield Service"
        ) { PermissionHelper.promptAccessibilityDisclosureAndOpen(this) }

        val restrictedHelpBtn = MaterialButton(
            this,
            null,
            com.google.android.material.R.attr.materialButtonOutlinedStyle
        ).apply {
            text = "Open App Info (If Restricted on Android 13+)"
            setOnClickListener { PermissionHelper.openAppDetailsSettings(this@PermissionsActivity) }
        }
        container.addView(restrictedHelpBtn)

        notifStatus = addPermissionCard(
            container,
            "4. Shield Notifications",
            "Alerts you with sound when a lock starts or finishes.",
            "Allow Notifications"
        ) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                notifLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }

        val pickAppsBtn = MaterialButton(
            this,
            null,
            com.google.android.material.R.attr.materialButtonOutlinedStyle
        ).apply {
            text = "Pick Phone Apps to Pause (Instagram, etc.)"
            setOnClickListener {
                startActivity(Intent(this@PermissionsActivity, AppSelectorActivity::class.java))
            }
        }

        doneButton = MaterialButton(this).apply {
            setBackgroundColor(Color.parseColor("#C26A4A"))
            setTextColor(Color.WHITE)
            setOnClickListener {
                ShieldMonitorService.ensureRunning(this@PermissionsActivity)
                finish()
            }
        }

        container.addView(pickAppsBtn)
        container.addView(doneButton)
        scroll.addView(container)
        setContentView(scroll)
    }

    override fun onResume() {
        super.onResume()
        refreshStatuses()
        ShieldMonitorService.ensureRunning(this)
    }

    private fun refreshStatuses() {
        val u = PermissionHelper.hasUsageAccess(this)
        val o = PermissionHelper.hasOverlayPermission(this)
        val a = PermissionHelper.isAccessibilityEnabled(this)
        val n = PermissionHelper.hasNotificationPermission(this)

        usageStatus.text = if (u) "Status: Granted" else "Status: Action Needed"
        overlayStatus.text = if (o) "Status: Granted" else "Status: Action Needed"
        accessStatus.text = if (a) "Status: Enabled" else "Status: Action Needed"
        notifStatus.text = if (n) "Status: Granted" else "Status: Optional / Recommended"

        doneButton.text = if (u && o && a) {
            "All Core Permissions Granted · Return to Aurelia"
        } else {
            "Return to Aurelia"
        }
    }

    private fun addPermissionCard(
        parent: LinearLayout,
        title: String,
        desc: String,
        actionLabel: String,
        onClick: () -> Unit
    ): TextView {
        val density = resources.displayMetrics.density
        val card = MaterialCardView(this).apply {
            radius = 16 * density
            setCardBackgroundColor(Color.WHITE)
            strokeWidth = (1 * density).toInt()
            strokeColor = Color.parseColor("#E8E1D9")
            val lp = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = (12 * density).toInt()
            }
            layoutParams = lp
        }

        val inner = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            val pad = (16 * density).toInt()
            setPadding(pad, pad, pad, pad)
        }

        val titleTv = TextView(this).apply {
            text = title
            textSize = 15f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#231F1D"))
        }

        val descTv = TextView(this).apply {
            text = desc
            textSize = 12f
            setTextColor(Color.parseColor("#6E655E"))
            setPadding(0, 8, 0, 8)
        }

        val statusTv = TextView(this).apply {
            textSize = 12f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#C26A4A"))
            setPadding(0, 0, 0, 10)
        }

        val btn = MaterialButton(this).apply {
            text = actionLabel
            setBackgroundColor(Color.parseColor("#5C7A67"))
            setTextColor(Color.WHITE)
            setOnClickListener { onClick() }
        }

        inner.addView(titleTv)
        inner.addView(descTv)
        inner.addView(statusTv)
        inner.addView(btn)
        card.addView(inner)
        parent.addView(card)
        return statusTv
    }
}
