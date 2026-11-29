# Keep JS Bridge methods callable from Android WebView
-keepclassmembers class com.nexushub.app.webview.NexusJsBridge {
    @android.webkit.JavascriptInterface <methods>;
}

# Keep Kotlinx Serialization models
-keepattributes *Annotation*, InnerClasses
-keep class com.nexushub.app.data.** { *; }
