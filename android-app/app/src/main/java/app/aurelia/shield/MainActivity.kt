package app.aurelia.shield

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import com.google.android.material.button.MaterialButton

class MainActivity : AppCompatActivity() {

    companion object {
        private const val START_URL = "https://aurelia-zeta-six.vercel.app/today"
        const val ACTION_OPEN_PERMISSIONS = "app.aurelia.shield.ACTION_OPEN_PERMISSIONS"
        const val ACTION_OPEN_APP_PICKER = "app.aurelia.shield.ACTION_OPEN_APP_PICKER"
    }

    private lateinit var rootContainer: FrameLayout
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var webView: WebView
    private lateinit var offlineOverlay: LinearLayout
    private lateinit var bridge: WebAppBridge
    private var filePathCallback: ValueCallback<Array<Uri>>? = null

    private val notifPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { notifyWebNativeState() }

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val uris = WebChromeClient.FileChooserParams.parseResult(
            result.resultCode,
            result.data
        )
        filePathCallback?.onReceiveValue(uris)
        filePathCallback = null
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        PermissionHelper.createNotificationChannels(this)

        rootContainer = FrameLayout(this)

        swipeRefresh = SwipeRefreshLayout(this).apply {
            setColorSchemeColors(Color.parseColor("#C26A4A"))
        }

        webView = WebView(this).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.parseColor("#FAF8F5"))
        }

        swipeRefresh.addView(webView)
        swipeRefresh.setOnChildScrollUpCallback { _, _ -> webView.scrollY > 0 }
        swipeRefresh.setOnRefreshListener {
            offlineOverlay.visibility = View.GONE
            webView.reload()
        }

        offlineOverlay = buildOfflineFallbackView()

        rootContainer.addView(swipeRefresh)
        rootContainer.addView(offlineOverlay)
        setContentView(rootContainer)

        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        with(webView.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        }

        bridge = WebAppBridge(this) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            } else {
                notifyWebNativeState()
            }
        }
        webView.addJavascriptInterface(bridge, "AureliaNativeBridge")

        webView.webViewClient = object : WebViewClient() {
            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                super.onPageStarted(view, url, favicon)
                offlineOverlay.visibility = View.GONE
                bridge.updateCurrentUrl(url)
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                swipeRefresh.isRefreshing = false
                bridge.updateCurrentUrl(url)
                if (WebAppBridge.isTrustedAppUrl(url)) {
                    notifyWebNativeState()
                }
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                super.onReceivedError(view, request, error)
                if (request?.isForMainFrame == true) {
                    swipeRefresh.isRefreshing = false
                    offlineOverlay.visibility = View.VISIBLE
                }
            }

            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val targetUri = request?.url ?: return false
                val targetUrl = targetUri.toString()
                if (isAllowedInAppUrl(targetUri)) {
                    bridge.updateCurrentUrl(targetUrl)
                    return false
                }
                runCatching {
                    startActivity(Intent(Intent.ACTION_VIEW, targetUri))
                }
                return true
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                callback: ValueCallback<Array<Uri>>?,
                params: FileChooserParams?
            ): Boolean {
                filePathCallback?.onReceiveValue(null)
                filePathCallback = callback
                val intent = params?.createIntent() ?: run {
                    filePathCallback = null
                    return false
                }
                return try {
                    fileChooserLauncher.launch(intent)
                    true
                } catch (_: Throwable) {
                    filePathCallback = null
                    false
                }
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    finish()
                }
            }
        })

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl(START_URL)
        }

        handleShortcutIntent(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleShortcutIntent(intent)
    }

    private fun handleShortcutIntent(intent: Intent?) {
        when (intent?.action) {
            ACTION_OPEN_PERMISSIONS -> startActivity(Intent(this, PermissionsActivity::class.java))
            ACTION_OPEN_APP_PICKER -> startActivity(Intent(this, AppSelectorActivity::class.java))
        }
    }

    private fun buildOfflineFallbackView(): LinearLayout {
        val density = resources.displayMetrics.density
        return LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            visibility = View.GONE
            setBackgroundColor(Color.parseColor("#FAF8F5"))
            val pad = (28 * density).toInt()
            setPadding(pad, pad, pad, pad)

            addView(TextView(context).apply {
                text = "You're Offline"
                textSize = 26f
                typeface = Typeface.SERIF
                setTextColor(Color.parseColor("#231F1D"))
                gravity = Gravity.CENTER
            })

            addView(TextView(context).apply {
                text = "Your active Aurelia Shield Locks and paused phone apps keep running on-device while offline. Reconnect to sync your calendar and focus history."
                textSize = 13f
                setTextColor(Color.parseColor("#6E655E"))
                gravity = Gravity.CENTER
                setPadding(0, (10 * density).toInt(), 0, (20 * density).toInt())
            })

            addView(MaterialButton(context).apply {
                text = "Retry Connection"
                setBackgroundColor(Color.parseColor("#C26A4A"))
                setTextColor(Color.WHITE)
                setOnClickListener {
                    offlineOverlay.visibility = View.GONE
                    webView.loadUrl(START_URL)
                }
            })

            addView(MaterialButton(
                context,
                null,
                com.google.android.material.R.attr.materialButtonOutlinedStyle
            ).apply {
                text = "Manage Shield & Phone Apps Offline"
                setOnClickListener {
                    startActivity(Intent(this@MainActivity, PermissionsActivity::class.java))
                }
            })
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onResume() {
        super.onResume()
        CookieManager.getInstance().flush()
        ShieldMonitorService.ensureRunning(this)
        notifyWebNativeState()
    }

    override fun onPause() {
        CookieManager.getInstance().flush()
        super.onPause()
    }

    private fun notifyWebNativeState() {
        if (!bridge.isTrustedHostActive) return
        webView.evaluateJavascript(
            "window.dispatchEvent(new Event('aureliaNativeUpdated'));",
            null
        )
    }

    private fun isAllowedInAppUrl(uri: Uri): Boolean {
        val scheme = uri.scheme?.lowercase() ?: return false
        val host = uri.host?.lowercase() ?: return false
        if (scheme == "https" && host == "aurelia-zeta-six.vercel.app") return true
        if (scheme == "https" && host == "jguettksbtovsdhkdtol.supabase.co") return true
        return false
    }
}
