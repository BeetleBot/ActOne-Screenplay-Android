# Add project specific ProGuard rules here.
# Rust calls these methods through JNI; R8 cannot see those references.
-keep class ink.iyal.actone.mobile.MainActivity {
    public static *** pickDocument(...);
    public static *** takeOpenDocument(...);
    public static *** setAppearance(...);
    public static *** getMaterialPalette(...);
    public static *** getDisplayName(...);
    public static *** resolveRealPath(...);
    public static *** hasStoragePermission(...);
    public static *** requestStoragePermission(...);
    public static *** checkFileExists(...);
}
-keep class ink.iyal.actone.mobile.MainActivity$Companion { *; }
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
#-keepattributes SourceFile,LineNumberTable

# If you keep the line number information, uncomment this to
# hide the original source file name.
#-renamesourcefileattribute SourceFile
