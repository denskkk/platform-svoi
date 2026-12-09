# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# If your project uses WebView with JS, uncomment the following
# and specify the fully qualified class name to the JavaScript interface
# class:
#-keepclassmembers class fqcn.of.javascript.interface.for.webview {
#   public *;
#}

# Uncomment this to preserve the line number information for
# debugging stack traces.
-keepattributes SourceFile,LineNumberTable

# If you keep the line number information, uncomment this to
# hide the original source file name.
-renamesourcefileattribute SourceFile

# Плагины Capacitor подключаются по имени класса (рефлексия), а их внутренности часто используют JSON/рефлексию.
# R8 без этих правил может вырезать нужные классы только в релизной сборке (из Google Play), и приложение падает.
-keep class com.getcapacitor.** { *; }
-keep class com.capacitorjs.** { *; }
-keep class getcapacitor.** { *; }
-keep class io.capawesome.** { *; }
-keep class ee.forgr.** { *; }
-keep class app.capgo.** { *; }
-keep class com.sviy_dlya_svoih.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin public class * { @com.getcapacitor.annotation.PluginMethod public <methods>; }
-keepclassmembers class * { @android.webkit.JavascriptInterface <methods>; }
-dontwarn com.getcapacitor.**
-dontwarn com.google.mlkit.**
-dontwarn com.google.android.gms.**
