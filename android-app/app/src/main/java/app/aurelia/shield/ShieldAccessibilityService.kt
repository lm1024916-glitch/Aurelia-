package app.aurelia.shield

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

class ShieldAccessibilityService : AccessibilityService() {

    private var lastBlockTimestamp = 0L

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return
        val pkg = event.packageName?.toString() ?: return
        if (pkg == packageName) return

        val block = ShieldStorage.getEffectiveBlockForPackage(this, pkg) ?: return
        val now = System.currentTimeMillis()

        if (!block.feedOnly) {
            if (now - lastBlockTimestamp > 1000L) {
                lastBlockTimestamp = now
                ShieldLockActivity.launch(this, pkg, block.label, feedOnly = false)
            }
            return
        }

        val root = rootInActiveWindow ?: return
        val inShortFormFeed = when (pkg) {
            "com.instagram.android" -> isInstagramReelsActive(root)
            "com.google.android.youtube" -> isYouTubeShortsActive(root)
            "com.zhiliaoapp.musically", "com.ss.android.ugc.trill" -> true
            else -> false
        }

        if (inShortFormFeed && now - lastBlockTimestamp > 1600L) {
            lastBlockTimestamp = now
            performGlobalAction(GLOBAL_ACTION_BACK)
            ShieldLockActivity.launch(this, pkg, block.label, feedOnly = true)
        }
    }

    override fun onInterrupt() {
        // No cleanup required
    }

    private fun isInstagramReelsActive(root: AccessibilityNodeInfo): Boolean {
        val reelsTabSelected = root.findAccessibilityNodeInfosByViewId(
            "com.instagram.android:id/clips_tab"
        ).any { it.isSelected }
        if (reelsTabSelected) return true

        val directViewIds = listOf(
            "com.instagram.android:id/clips_viewer_view_pager",
            "com.instagram.android:id/clips_media_component",
            "com.instagram.android:id/reel_viewer_root"
        )
        for (viewId in directViewIds) {
            val found = root.findAccessibilityNodeInfosByViewId(viewId)
            if (found.any { it.isVisibleToUser }) return true
        }

        return scanBoundedNodes(root) { node ->
            val id = node.viewIdResourceName ?: ""
            val desc = node.contentDescription?.toString() ?: ""
            (node.isSelected && desc.equals("Reels", ignoreCase = true)) ||
                id.contains("clips_viewer", ignoreCase = true)
        }
    }

    private fun isYouTubeShortsActive(root: AccessibilityNodeInfo): Boolean {
        val directViewIds = listOf(
            "com.google.android.youtube:id/reel_recycler",
            "com.google.android.youtube:id/reel_player_page_container"
        )
        for (viewId in directViewIds) {
            val found = root.findAccessibilityNodeInfosByViewId(viewId)
            if (found.any { it.isVisibleToUser }) return true
        }

        return scanBoundedNodes(root) { node ->
            val id = node.viewIdResourceName ?: ""
            val desc = node.contentDescription?.toString() ?: ""
            (node.isSelected && desc.equals("Shorts", ignoreCase = true)) ||
                id.contains("reel_player", ignoreCase = true)
        }
    }

    private fun scanBoundedNodes(
        root: AccessibilityNodeInfo,
        predicate: (AccessibilityNodeInfo) -> Boolean
    ): Boolean {
        val queue = ArrayDeque<AccessibilityNodeInfo>()
        queue.add(root)
        var visited = 0
        while (queue.isNotEmpty() && visited < 120) {
            val current = queue.removeFirst()
            visited++
            if (predicate(current)) return true
            for (i in 0 until current.childCount) {
                val child = current.getChild(i) ?: continue
                queue.add(child)
            }
        }
        return false
    }
}
