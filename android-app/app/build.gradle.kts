import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val localKeystorePropsFile = rootProject.file("keystore.properties")
val localKeystoreProps = Properties()
if (localKeystorePropsFile.exists()) {
    localKeystorePropsFile.inputStream().use { localKeystoreProps.load(it) }
}

android {
    namespace = "app.aurelia.shield"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.aurelia.shield"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    signingConfigs {
        create("release") {
            val envPath = System.getenv("AURELIA_KEYSTORE_PATH")
            val propPath = localKeystoreProps.getProperty("storeFile")
            if (!envPath.isNullOrBlank()) {
                storeFile = file(envPath)
                storePassword = System.getenv("AURELIA_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("AURELIA_KEYSTORE_ALIAS")
                keyPassword = System.getenv("AURELIA_KEY_PASSWORD")
            } else if (!propPath.isNullOrBlank()) {
                storeFile = rootProject.file(propPath)
                storePassword = localKeystoreProps.getProperty("storePassword")
                keyAlias = localKeystoreProps.getProperty("keyAlias")
                keyPassword = localKeystoreProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            val hasSigning = !System.getenv("AURELIA_KEYSTORE_PATH").isNullOrBlank() ||
                !localKeystoreProps.getProperty("storeFile").isNullOrBlank()
            if (hasSigning) {
                signingConfig = signingConfigs.getByName("release")
            }
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlin {
        compilerOptions {
            jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
        }
    }

    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.swiperefreshlayout:swiperefreshlayout:1.1.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
}
