plugins {
    id("com.android.application")
}

android {
    namespace = "app.fieldbook"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.fieldbook.notes"
        minSdk = 24
        targetSdk = 35
        versionCode = 11
        versionName = "1.0.10"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }
}

dependencies {
    implementation("androidx.core:core:1.13.1")
}
