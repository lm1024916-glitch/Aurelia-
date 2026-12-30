package app.aurelia.shield

import android.content.Intent
import android.net.Uri
import android.webkit.JavascriptInterface

class WebAppBridge(
    private val activity: MainActivity,
    private val requestNotifPermission: () -> Unit
) {
    @Volatile
    var isTrustedHostActive: Boolean = false

    fun updateCurrentUrl(url: String?) {
        isTrustedHostActive = isTrustedAppUrl(url)
    }

    @JavascriptInterface
    fun isNativeAndroidApp(): Boolean {
        return isTrustedHostActive
    }

    @JavascriptInterface
    fun getPermissionStatusJson(): String {
        if (!isTrustedHostActive) return "{}"
        return PermissionHelper.buildPermissionStatusJson(activity)
    }

    @JavascriptInterface
    fun requestUsageAccess() {
        if (!isTrustedHostActive) return
        activity.runOnUiThread {
            PermissionHelper.openUsageAccessSettings(activity)
        }
    }

    @JavascriptInterface
    fun requestOverlayPermission() {
        if (!isTrustedHostActive) return
        activity.runOnUiThread {
            PermissionHelper.openOverlaySettings(activity)
        }
    }

    @JavascriptInterface
    fun requestAccessibilityPermission() {
        if (!isTrustedHostActive) return
        activity.runOnUiThread {
            PermissionHelper.promptAccessibilityDisclosureAndOpen(activity)
        }
    }

    @JavascriptInterface
    fun requestNotificationPermission() {
        if (!isTrustedHostActive) return
        activity.runOnUiThread {
            requestNotifPermission()
        }
    }

    @JavascriptInterface
    fun openPermissionWizard() {
        if (!isTrustedHostActive) return
        activity.runOnUiThread {
            activity.startActivity(Intent(activity, PermissionsActivity::class.java))
        }
    }

    @JavascriptInterface
    fun openAppPicker() {
        if (!isTrustedHostActive) return
        activity.runOnUiThread {
            activity.startActivity(Intent(activity, AppSelectorActivity::class.java))
        }
    }

    @JavascriptInterface
    fun getSelectedAppsJson(): String {
        if (!isTrustedHostActive) return "[]"
        return ShieldStorage.getSelectedAppsJson(activity)
    }

    @JavascriptInterface
    fun syncShieldRulesJson(payloadJson: String) {
        if (!isTrustedHostActive) return
        ShieldStorage.syncFromWeb(activity, payloadJson)
        ShieldMonitorService.ensureRunning(activity)
    }

    @JavascriptInterface
    fun isShieldEnforced(): Boolean {
        if (!isTrustedHostActive) return false
        return PermissionHelper.allShieldPermissionsGranted(activity)
    }

    @JavascriptInterface
    fun getAppVersion(): String {
        return "1.1.0"
    }

    companion object {
        /** The only website this app opens and trusts. */
        const val APP_HOST = "aurelia-planner.fly.dev"

        fun isTrustedAppUrl(rawUrl: String?): Boolean {
            if (rawUrl.isNullOrBlank()) return false
            val uri = runCatching { Uri.parse(rawUrl) }.getOrNull() ?: return false
            val scheme = uri.scheme?.lowercase() ?: return false
            val host = uri.host?.lowercase() ?: return false
            return scheme == "https" && host == APP_HOST
        }
    }
}
