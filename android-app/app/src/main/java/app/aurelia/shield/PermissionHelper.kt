package app.aurelia.shield

import android.Manifest
import android.accessibilityservice.AccessibilityServiceInfo
import android.app.AppOpsManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Process
import android.provider.Settings
import android.view.accessibility.AccessibilityManager
import androidx.appcompat.app.AlertDialog
import androidx.core.content.ContextCompat
import org.json.JSONObject

object PermissionHelper {
    const val CHANNEL_STATUS = "aurelia_shield_status"
    const val CHANNEL_ALERTS = "aurelia_shield_alerts"

    fun hasUsageAccess(context: Context): Boolean {
        val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as? AppOpsManager
            ?: return false
        val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            appOps.unsafeCheckOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.packageName
            )
        } else {
            @Suppress("DEPRECATION")
            appOps.checkOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.packageName
            )
        }
        return mode == AppOpsManager.MODE_ALLOWED
    }

    fun hasOverlayPermission(context: Context): Boolean {
        return Settings.canDrawOverlays(context)
    }

    fun isAccessibilityEnabled(context: Context): Boolean {
        val expected = ComponentName(context, ShieldAccessibilityService::class.java)
        val expectedFlat = expected.flattenToString()
        val expectedShort = "${context.packageName}/.${ShieldAccessibilityService::class.java.simpleName}"

        val am = context.getSystemService(Context.ACCESSIBILITY_SERVICE) as? AccessibilityManager
        if (am != null) {
            val enabledList = am.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK)
            if (enabledList.any {
                val id = it.id ?: ""
                id.equals(expectedFlat, ignoreCase = true) ||
                    id.equals(expectedShort, ignoreCase = true)
            }) {
                return true
            }
        }

        val raw = Settings.Secure.getString(
            context.contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        ) ?: return false
        return raw.split(':').any {
            it.equals(expectedFlat, ignoreCase = true) ||
                it.equals(expectedShort, ignoreCase = true)
        }
    }

    fun hasNotificationPermission(context: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return true
        return ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.POST_NOTIFICATIONS
        ) == PackageManager.PERMISSION_GRANTED
    }

    fun allShieldPermissionsGranted(context: Context): Boolean {
        return hasUsageAccess(context) &&
            hasOverlayPermission(context) &&
            isAccessibilityEnabled(context)
    }

    fun buildPermissionStatusJson(context: Context): String {
        val usage = hasUsageAccess(context)
        val overlay = hasOverlayPermission(context)
        val accessibility = isAccessibilityEnabled(context)
        val notifications = hasNotificationPermission(context)
        return JSONObject().apply {
            put("usageAccess", usage)
            put("overlay", overlay)
            put("accessibility", accessibility)
            put("notifications", notifications)
            put("allGranted", usage && overlay && accessibility)
        }.toString()
    }

    fun openUsageAccessSettings(context: Context) {
        val specific = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
            data = Uri.parse("package:${context.packageName}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        val generic = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        runCatching { context.startActivity(specific) }
            .onFailure { runCatching { context.startActivity(generic) } }
    }

    fun openOverlaySettings(context: Context) {
        val intent = Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:${context.packageName}")
        ).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        runCatching { context.startActivity(intent) }
    }

    fun promptAccessibilityDisclosureAndOpen(context: Context) {
        val openAction = {
            val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            runCatching { context.startActivity(intent) }
            Unit
        }

        if (context is android.app.Activity && !context.isFinishing) {
            AlertDialog.Builder(context)
                .setTitle("Enable Aurelia Distraction Shield")
                .setMessage(
                    "Aurelia needs Android Accessibility permission solely to detect when you open locked apps or Reels/Shorts feeds so it can pause distractions until your timer finishes.\n\n" +
                        "• Aurelia NEVER reads messages, passwords, or keystrokes.\n" +
                        "• On Android 13–15, if the toggle appears grayed out, open App Info -> tap ⋮ (top right) -> Allow restricted settings."
                )
                .setPositiveButton("Open Accessibility Settings") { _, _ ->
                    openAction()
                }
                .setNeutralButton("App Info") { _, _ ->
                    openAppDetailsSettings(context)
                }
                .setNegativeButton("Cancel", null)
                .show()
        } else {
            openAction()
        }
    }

    fun openAppDetailsSettings(context: Context) {
        val intent = Intent(
            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.parse("package:${context.packageName}")
        ).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        runCatching { context.startActivity(intent) }
    }

    fun createNotificationChannels(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            ?: return

        val statusChannel = NotificationChannel(
            CHANNEL_STATUS,
            "Active App Shield",
            NotificationManager.IMPORTANCE_LOW
        ).apply {
            description = "Shows while Aurelia Shield Lock is actively pausing distracting apps."
            setShowBadge(false)
        }

        val alertsChannel = NotificationChannel(
            CHANNEL_ALERTS,
            "Shield Lock & Unlock Alerts",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Notifies when an app shield session locks or finishes."
        }

        nm.createNotificationChannel(statusChannel)
        nm.createNotificationChannel(alertsChannel)
    }
}
