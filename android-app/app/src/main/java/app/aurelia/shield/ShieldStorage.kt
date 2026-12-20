package app.aurelia.shield

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

data class NativeBlockRule(
    val key: String,
    val label: String,
    val pattern: String,
    val allowCoreFeatures: Boolean,
    val scheduleWindow: String,
    val packages: List<String>
)

data class SelectedPhoneApp(
    val packageName: String,
    val label: String,
    val feedOnly: Boolean
)

data class ActivePackageBlock(
    val label: String,
    val feedOnly: Boolean
)

object ShieldStorage {
    private const val PREFS_NAME = "aurelia_shield_prefs"
    private const val KEY_STRICT_ACTIVE = "strict_mode_active"
    private const val KEY_STRICT_ENDS_MS = "strict_ends_at_ms"
    private const val KEY_LOCK_LABEL = "strict_lock_label"
    private const val KEY_NATIVE_RULES_JSON = "native_rules_json"
    private const val KEY_SELECTED_APPS_JSON = "selected_apps_json"

    private fun prefs(context: Context): SharedPreferences {
        return context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    }

    fun isStrictLockActive(context: Context): Boolean {
        val p = prefs(context)
        val active = p.getBoolean(KEY_STRICT_ACTIVE, false)
        val endsAt = p.getLong(KEY_STRICT_ENDS_MS, 0L)
        if (!active || endsAt <= 0L) return false
        if (System.currentTimeMillis() >= endsAt) {
            clearExpiredStrictLock(context)
            return false
        }
        return true
    }

    fun getStrictEndsAtMs(context: Context): Long {
        if (!isStrictLockActive(context)) return 0L
        return prefs(context).getLong(KEY_STRICT_ENDS_MS, 0L)
    }

    fun getStrictLockLabel(context: Context): String {
        return prefs(context).getString(KEY_LOCK_LABEL, null) ?: "Aurelia Timed Lock"
    }

    fun clearExpiredStrictLock(context: Context): Boolean {
        val p = prefs(context)
        val wasActive = p.getBoolean(KEY_STRICT_ACTIVE, false)
        val endsAt = p.getLong(KEY_STRICT_ENDS_MS, 0L)
        if (wasActive && endsAt > 0L && System.currentTimeMillis() >= endsAt) {
            p.edit()
                .putBoolean(KEY_STRICT_ACTIVE, false)
                .putLong(KEY_STRICT_ENDS_MS, 0L)
                .apply()
            return true
        }
        return false
    }

    fun syncFromWeb(context: Context, rawJson: String) {
        val obj = runCatching { JSONObject(rawJson) }.getOrNull() ?: return
        val p = prefs(context)

        val now = System.currentTimeMillis()
        val existingStrict = p.getBoolean(KEY_STRICT_ACTIVE, false) &&
            p.getLong(KEY_STRICT_ENDS_MS, 0L) > now
        val existingEndsAt = p.getLong(KEY_STRICT_ENDS_MS, 0L)

        val incomingStrict = obj.optBoolean("strictModeActive", false)
        val incomingEndsAt = obj.optLong("strictEndsAtMs", 0L)
        val incomingValidStrict = incomingStrict && incomingEndsAt > now

        val finalStrict = existingStrict || incomingValidStrict
        val finalEndsAt = when {
            existingStrict && incomingValidStrict -> maxOf(existingEndsAt, incomingEndsAt)
            existingStrict -> existingEndsAt
            incomingValidStrict -> incomingEndsAt
            else -> 0L
        }

        val incomingRules = obj.optJSONArray("nativeRules") ?: JSONArray()
        val existingRules = getNativeRules(context)

        val editor = p.edit()
            .putBoolean(KEY_STRICT_ACTIVE, finalStrict)
            .putLong(KEY_STRICT_ENDS_MS, finalEndsAt)

        // Prevent removing active rules while an unexpired Strict Lock is active
        if (!(existingStrict && incomingRules.length() < existingRules.size)) {
            editor.putString(KEY_NATIVE_RULES_JSON, incomingRules.toString())
        }

        val exportedLabel = obj.optString("lockLabel", "")
        if (exportedLabel.isNotBlank()) {
            editor.putString(KEY_LOCK_LABEL, exportedLabel)
        }
        editor.apply()
    }

    fun getNativeRules(context: Context): List<NativeBlockRule> {
        val raw = prefs(context).getString(KEY_NATIVE_RULES_JSON, "[]") ?: "[]"
        val arr = runCatching { JSONArray(raw) }.getOrNull() ?: return emptyList()
        val list = mutableListOf<NativeBlockRule>()
        for (i in 0 until arr.length()) {
            val item = arr.optJSONObject(i) ?: continue
            val pkgsArr = item.optJSONArray("packages") ?: JSONArray()
            val pkgs = mutableListOf<String>()
            for (j in 0 until pkgsArr.length()) {
                val pkg = pkgsArr.optString(j).trim()
                if (pkg.isNotEmpty()) pkgs.add(pkg)
            }
            list.add(
                NativeBlockRule(
                    key = item.optString("key"),
                    label = item.optString("label", "Shield"),
                    pattern = item.optString("pattern"),
                    allowCoreFeatures = item.optBoolean("allowCoreFeatures", true),
                    scheduleWindow = item.optString("scheduleWindow", "All day"),
                    packages = pkgs
                )
            )
        }
        return list
    }

    fun getSelectedApps(context: Context): List<SelectedPhoneApp> {
        val raw = prefs(context).getString(KEY_SELECTED_APPS_JSON, "[]") ?: "[]"
        val arr = runCatching { JSONArray(raw) }.getOrNull() ?: return emptyList()
        val list = mutableListOf<SelectedPhoneApp>()
        for (i in 0 until arr.length()) {
            val item = arr.optJSONObject(i) ?: continue
            val pkg = item.optString("packageName").trim()
            if (pkg.isEmpty()) continue
            list.add(
                SelectedPhoneApp(
                    packageName = pkg,
                    label = item.optString("label", pkg),
                    feedOnly = item.optBoolean("feedOnly", false)
                )
            )
        }
        return list
    }

    fun getSelectedAppsJson(context: Context): String {
        return prefs(context).getString(KEY_SELECTED_APPS_JSON, "[]") ?: "[]"
    }

    fun setSelectedApps(context: Context, apps: List<SelectedPhoneApp>): Boolean {
        if (isStrictLockActive(context)) {
            val existing = getSelectedApps(context).map { it.packageName }.toSet()
            val incoming = apps.map { it.packageName }.toSet()
            if (!incoming.containsAll(existing)) {
                return false
            }
        }
        val arr = JSONArray()
        for (app in apps) {
            arr.put(
                JSONObject().apply {
                    put("packageName", app.packageName)
                    put("label", app.label)
                    put("feedOnly", app.feedOnly)
                }
            )
        }
        prefs(context).edit().putString(KEY_SELECTED_APPS_JSON, arr.toString()).apply()
        return true
    }

    fun shouldRunMonitor(context: Context): Boolean {
        if (!PermissionHelper.allShieldPermissionsGranted(context)) return false
        if (isStrictLockActive(context)) return true
        return getNativeRules(context).any { it.packages.isNotEmpty() } ||
            getSelectedApps(context).isNotEmpty()
    }

    fun getEffectiveBlockForPackage(context: Context, packageName: String): ActivePackageBlock? {
        if (packageName.isBlank() || packageName == context.packageName) return null
        val strictActive = isStrictLockActive(context)

        // Check selected phone apps first (explicit user pause selection)
        val selected = getSelectedApps(context).firstOrNull { it.packageName == packageName }
        if (selected != null) {
            return ActivePackageBlock(
                label = selected.label,
                feedOnly = selected.feedOnly
            )
        }

        // Check synced Aurelia rules (Instagram, YouTube, TikTok, etc.)
        val matchingRules = getNativeRules(context).filter { rule ->
            rule.packages.contains(packageName) &&
                (strictActive || isScheduleWindowActive(rule.scheduleWindow))
        }
        if (matchingRules.isEmpty()) return null

        // If ANY active rule requests full block (allowCoreFeatures == false), full pause wins
        val fullRule = matchingRules.firstOrNull { !it.allowCoreFeatures }
        if (fullRule != null) {
            return ActivePackageBlock(
                label = friendlyAppName(packageName, fullRule.label),
                feedOnly = false
            )
        }
        val feedRule = matchingRules.first()
        return ActivePackageBlock(
            label = friendlyAppName(packageName, feedRule.label),
            feedOnly = true
        )
    }

    private fun friendlyAppName(packageName: String, fallback: String): String {
        return when (packageName) {
            "com.instagram.android" -> "Instagram"
            "com.google.android.youtube" -> "YouTube"
            "com.zhiliaoapp.musically", "com.ss.android.ugc.trill" -> "TikTok"
            "com.facebook.katana", "com.facebook.lite" -> "Facebook"
            "com.snapchat.android" -> "Snapchat"
            "com.twitter.android" -> "X"
            "com.reddit.frontpage" -> "Reddit"
            else -> fallback
        }
    }

    private fun isScheduleWindowActive(window: String): Boolean {
        val clean = window.trim()
        if (clean.isEmpty() || clean.equals("All day", ignoreCase = true)) return true
        val parts = clean.split("-")
        if (parts.size != 2) return true
        val start = parseMinutes(parts[0].trim()) ?: return true
        val end = parseMinutes(parts[1].trim()) ?: return true
        val cal = Calendar.getInstance()
        val now = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)
        return if (start <= end) {
            now in start..end
        } else {
            now >= start || now <= end
        }
    }

    private fun parseMinutes(hhmm: String): Int? {
        val segs = hhmm.split(":")
        if (segs.size != 2) return null
        val h = segs[0].toIntOrNull() ?: return null
        val m = segs[1].toIntOrNull() ?: return null
        return h * 60 + m
    }
}
