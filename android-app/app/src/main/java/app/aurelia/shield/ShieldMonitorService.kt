package app.aurelia.shield

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat

class ShieldMonitorService : Service() {

    companion object {
        private const val NOTIF_STATUS_ID = 1001
        private const val NOTIF_UNLOCK_ID = 1002
        private const val POLL_INTERVAL_MS = 900L

        fun ensureRunning(context: Context) {
            val appCtx = context.applicationContext
            if (!ShieldStorage.shouldRunMonitor(appCtx)) {
                appCtx.stopService(Intent(appCtx, ShieldMonitorService::class.java))
                return
            }
            val intent = Intent(appCtx, ShieldMonitorService::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                runCatching { appCtx.startForegroundService(intent) }
            } else {
                runCatching { appCtx.startService(intent) }
            }
        }
    }

    private val handler = Handler(Looper.getMainLooper())
    private var lastLaunchedLockAt = 0L
    private var lastStatusUpdateAt = 0L

    private val pollRunnable = object : Runnable {
        override fun run() {
            tickMonitor()
            handler.postDelayed(this, POLL_INTERVAL_MS)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        PermissionHelper.createNotificationChannels(this)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val notification = buildStatusNotification()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(
                NOTIF_STATUS_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            )
        } else {
            startForeground(NOTIF_STATUS_ID, notification)
        }

        handler.removeCallbacks(pollRunnable)
        handler.post(pollRunnable)
        return START_STICKY
    }

    override fun onDestroy() {
        handler.removeCallbacks(pollRunnable)
        super.onDestroy()
    }

    private fun tickMonitor() {
        if (ShieldStorage.clearExpiredStrictLock(this)) {
            postUnlockNotification()
        }

        if (!ShieldStorage.shouldRunMonitor(this)) {
            stopSelf()
            return
        }

        val now = System.currentTimeMillis()
        if (now - lastStatusUpdateAt > 15_000L) {
            lastStatusUpdateAt = now
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            nm?.notify(NOTIF_STATUS_ID, buildStatusNotification())
        }

        if (!PermissionHelper.hasUsageAccess(this)) return
        val topPkg = detectForegroundPackage() ?: return
        val block = ShieldStorage.getEffectiveBlockForPackage(this, topPkg) ?: return

        if (!block.feedOnly && now - lastLaunchedLockAt > 1200L) {
            lastLaunchedLockAt = now
            ShieldLockActivity.launch(this, topPkg, block.label, feedOnly = false)
        }
    }

    private fun detectForegroundPackage(): String? {
        val usm = getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager
            ?: return null
        val end = System.currentTimeMillis()
        val start = end - 8_000L
        val events = runCatching { usm.queryEvents(start, end) }.getOrNull() ?: return null
        val event = UsageEvents.Event()
        var latestPkg: String? = null
        var latestTs = 0L
        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            val resumedEvent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                event.eventType == UsageEvents.Event.ACTIVITY_RESUMED
            } else {
                @Suppress("DEPRECATION")
                event.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND
            }
            if (resumedEvent && event.timeStamp >= latestTs) {
                latestTs = event.timeStamp
                latestPkg = event.packageName
            }
        }
        return latestPkg
    }

    private fun buildStatusNotification(): Notification {
        val endsAt = ShieldStorage.getStrictEndsAtMs(this)
        val contentText = if (endsAt > System.currentTimeMillis()) {
            val minsLeft = ((endsAt - System.currentTimeMillis()) / 60_000L).coerceAtLeast(1L)
            "${ShieldStorage.getStrictLockLabel(this)} · ~${minsLeft}m left"
        } else {
            "App & distraction shields are active"
        }

        val openIntent = PendingIntent.getActivity(
            this,
            10,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        return NotificationCompat.Builder(this, PermissionHelper.CHANNEL_STATUS)
            .setSmallIcon(R.drawable.ic_aurelia_shield)
            .setContentTitle("Aurelia Shield Armed")
            .setContentText(contentText)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(openIntent)
            .build()
    }

    private fun postUnlockNotification() {
        if (!PermissionHelper.hasNotificationPermission(this)) return
        val openIntent = PendingIntent.getActivity(
            this,
            11,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        val notif = NotificationCompat.Builder(this, PermissionHelper.CHANNEL_ALERTS)
            .setSmallIcon(R.drawable.ic_aurelia_shield)
            .setContentTitle("Aurelia Shield Lock Complete")
            .setContentText("Your timed distraction lock finished. Apps are unlocked.")
            .setAutoCancel(true)
            .setContentIntent(openIntent)
            .build()

        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
        nm?.notify(NOTIF_UNLOCK_ID, notif)
    }
}
