plugins {
    id("com.android.application")
}

// The website the app opens. Set it in gradle.properties (twaHost).
val twaHost: String = providers.gradleProperty("twaHost").get()

android {
    namespace = "com.andreeugene.everychapter"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.andreeugene.everychapter"
        minSdk = 21
        targetSdk = 36
        // Raise versionCode by 1 for every upload to Google Play.
        versionCode = 1
        versionName = "1.0"

        manifestPlaceholders["hostName"] = twaHost
        manifestPlaceholders["launchUrl"] = "https://$twaHost/"
        resValue(
            "string", "asset_statements",
            "[{\"relation\": [\"delegate_permission/common.handle_all_urls\"], " +
                "\"target\": {\"namespace\": \"web\", \"site\": \"https://$twaHost\"}}]"
        )
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }
}

dependencies {
    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.5.0")
}
