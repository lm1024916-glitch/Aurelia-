package app.aurelia.shield

import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.os.Bundle
import android.widget.CheckBox
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Switch
import android.widget.TextView
import android.widget.Toast
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.google.android.material.button.MaterialButton
import com.google.android.material.card.MaterialCardView

class AppSelectorActivity : AppCompatActivity() {

    private val priorityPackages = listOf(
        "com.instagram.android",
        "com.google.android.youtube",
        "com.zhiliaoapp.musically",
        "com.ss.android.ugc.trill",
        "com.facebook.katana",
        "com.snapchat.android",
        "com.twitter.android",
        "com.reddit.frontpage"
    )

    private val shortFormPackages = setOf(
        "com.instagram.android",
        "com.google.android.youtube"
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)

        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = true
            isAppearanceLightNavigationBars = true
        }

        val strictActive = ShieldStorage.isStrictLockActive(this)
        val currentMap = ShieldStorage.getSelectedApps(this)
            .associateBy { it.packageName }
            .toMutableMap()

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#FAF8F5"))
            val pad = (18 * resources.displayMetrics.density).toInt()
            setPadding(pad, pad, pad, pad)
        }

        val basePad = (18 * resources.displayMetrics.density).toInt()
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            view.setPadding(
                basePad + bars.left,
                basePad + bars.top,
                basePad + bars.right,
                basePad + bars.bottom
            )
            insets
        }

        val header = TextView(this).apply {
            text = "Pause Installed Phone Apps"
            textSize = 24f
            typeface = Typeface.SERIF
            setTextColor(Color.parseColor("#231F1D"))
        }

        val sub = TextView(this).apply {
            text = if (strictActive) {
                "Strict Shield Lock is running: you may add more apps, but paused apps stay locked until the timer completes."
            } else {
                "Select apps on your phone to pause when Aurelia Shields are armed."
            }
            textSize = 12f
            setTextColor(Color.parseColor("#6E655E"))
            setPadding(0, 8, 0, 16)
        }

        val scroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
        }
        val listLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }

        val pm = packageManager
        val mainIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        @Suppress("DEPRECATION")
        val resolved = pm.queryIntentActivities(mainIntent, 0)
            .distinctBy { it.activityInfo.packageName }
            .filter { it.activityInfo.packageName != packageName }
            .sortedWith(
                compareBy<android.content.pm.ResolveInfo>(
                    {
                        val idx = priorityPackages.indexOf(it.activityInfo.packageName)
                        if (idx == -1) Int.MAX_VALUE else idx
                    },
                    { it.loadLabel(pm).toString().lowercase() }
                )
            )

        val density = resources.displayMetrics.density
        for (info in resolved) {
            val pkg = info.activityInfo.packageName
            val label = info.loadLabel(pm).toString()
            val existing = currentMap[pkg]
            val lockedCurrently = strictActive && existing != null

            val card = MaterialCardView(this).apply {
                radius = 14 * density
                setCardBackgroundColor(Color.WHITE)
                strokeWidth = (1 * density).toInt()
                strokeColor = Color.parseColor("#E8E1D9")
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = (10 * density).toInt() }
            }

            val row = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                val p = (14 * density).toInt()
                setPadding(p, p, p, p)
            }

            val topRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
            }

            val titleTv = TextView(this).apply {
                text = label
                textSize = 15f
                typeface = Typeface.DEFAULT_BOLD
                setTextColor(Color.parseColor("#231F1D"))
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }

            val switchView = Switch(this).apply {
                isChecked = existing != null
                isEnabled = !lockedCurrently
            }

            topRow.addView(titleTv)
            topRow.addView(switchView)
            row.addView(topRow)

            var feedCheck: CheckBox? = null
            if (shortFormPackages.contains(pkg)) {
                feedCheck = CheckBox(this).apply {
                    text = "Feed-Only (block Reels/Shorts, keep DMs open)"
                    textSize = 12f
                    isChecked = existing?.feedOnly ?: false
                    isEnabled = !lockedCurrently
                    setOnCheckedChangeListener { _, checked ->
                        if (switchView.isChecked) {
                            currentMap[pkg] = SelectedPhoneApp(pkg, label, checked)
                        }
                    }
                }
                row.addView(feedCheck)
            }

            switchView.setOnCheckedChangeListener { _, isChecked ->
                if (isChecked) {
                    currentMap[pkg] = SelectedPhoneApp(
                        pkg,
                        label,
                        feedCheck?.isChecked ?: false
                    )
                } else if (!lockedCurrently) {
                    currentMap.remove(pkg)
                }
            }

            card.addView(row)
            listLayout.addView(card)
        }

        scroll.addView(listLayout)

        val saveBtn = MaterialButton(this).apply {
            text = "Save Paused Apps"
            setBackgroundColor(Color.parseColor("#C26A4A"))
            setTextColor(Color.WHITE)
            setOnClickListener {
                val ok = ShieldStorage.setSelectedApps(this@AppSelectorActivity, currentMap.values.toList())
                if (!ok) {
                    Toast.makeText(
                        this@AppSelectorActivity,
                        "Strict Lock active — cannot uncheck locked apps until timer ends.",
                        Toast.LENGTH_SHORT
                    ).show()
                    return@setOnClickListener
                }
                ShieldMonitorService.ensureRunning(this@AppSelectorActivity)
                finish()
            }
        }

        root.addView(header)
        root.addView(sub)
        root.addView(scroll)
        root.addView(saveBtn)
        setContentView(root)
    }
}
