@file:Suppress("UnstableApiUsage")

import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.compose.compiler)
    alias(libs.plugins.hiddenApi.refine)
    alias(libs.plugins.kotlin.parcelize)
    alias(libs.plugins.kotlin.serialization)
}

val isRelease = System.getenv("RELEASE")?.toBoolean() ?: false

// The Endcord mobile repository is configured once, in the root project's gradle.properties
val endcordRepository: String = run {
    val props = Properties()
    rootDir.resolve("../gradle.properties").takeIf { it.exists() }?.inputStream()?.use(props::load)
    props.getProperty("endcord.repository") ?: "rootpoii/endcord-mobile"
}
val gitCurrentBranch = providers.execIgnoreCode("git", "symbolic-ref", "--quiet", "--short", "HEAD").takeIf { it.isNotEmpty() }
val gitLatestCommit = providers.execIgnoreCode("git", "rev-parse", "--short", "HEAD")
val gitHasLocalCommits = gitCurrentBranch?.let { branch ->
    val remoteBranchExists = providers.execIgnoreCode("git", "ls-remote", "--heads", "origin", branch)
        .isNotEmpty()

    remoteBranchExists && providers.execIgnoreCode("git", "log", "origin/$branch..HEAD").isNotEmpty()
} ?: false
val gitHasHasLocalChanges = providers.execIgnoreCode("git", "status", "-s").isNotEmpty()

android {
    namespace = "com.endcord.installer"
    compileSdk = 36

    defaultConfig {
        minSdk = 24
        targetSdk = 36
        // CI passes the release version (for example 1.2.3) in INSTALLER_VERSION
        val installerVersion = System.getenv("INSTALLER_VERSION")?.removePrefix("v")?.takeIf { it.isNotBlank() } ?: "1.0.0"
        val (major, minor, patch) = installerVersion.split('.').map { it.toInt() } + listOf(0, 0)
        versionCode = major * 10_000 + minor * 100 + patch
        versionName = installerVersion

        vectorDrawables {
            useSupportLibrary = true
        }

        buildConfigField("String", "TAG", "\"EndcordInstaller\"")
        buildConfigField("String", "SUPPORT_SERVER", "\"endcord\"")
        buildConfigField("String", "GITHUB_REPO", "\"$endcordRepository\"")

        // Aliuhook and the base Discord APK are published on the Aliucord maven
        buildConfigField("String", "MAVEN_URL", "\"https://maven.aliucord.com/releases\"")
        // Used when the Aliucord maven can't be reached: next's build publishes Aliuhook, built from the same sources, in
        // the same layout on builds-next
        buildConfigField("String", "MAVEN_MIRROR_URL", "\"https://raw.githubusercontent.com/$endcordRepository/builds-next/maven\"")

        buildConfigField("Boolean", "RELEASE", isRelease.toString())
        buildConfigField("String", "GIT_BRANCH", "\"$gitCurrentBranch\"")
        buildConfigField("String", "GIT_COMMIT", "\"$gitLatestCommit\"")
        buildConfigField("boolean", "GIT_LOCAL_COMMITS", "$gitHasLocalCommits")
        buildConfigField("boolean", "GIT_LOCAL_CHANGES", "$gitHasHasLocalChanges")
    }

    signingConfigs {
        create("release") {
            enableV1Signing = true
            enableV2Signing = true
            enableV3Signing = true
            enableV4Signing = true
            keyAlias = System.getenv("SIGNING_KEY_ALIAS")
            keyPassword = System.getenv("SIGNING_KEY_PASSWORD")
            storeFile = System.getenv("SIGNING_STORE_FILE")?.let(::File)
            storePassword = System.getenv("SIGNING_STORE_PASSWORD")
        }
    }

    buildTypes {
        val isRelease = System.getenv("RELEASE")?.toBoolean() ?: false
        val hasReleaseSigning = System.getenv("SIGNING_STORE_PASSWORD")?.isNotEmpty() == true

        if (isRelease && !hasReleaseSigning)
            error("Missing keystore in a release workflow!")

        release {
            isMinifyEnabled = true
            isShrinkResources = true
            isCrunchPngs = true
            signingConfig = signingConfigs.getByName(if (hasReleaseSigning) "release" else "debug")
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }

        create("staging") {
            isMinifyEnabled = true
            isShrinkResources = true
            isCrunchPngs = true
            signingConfig = signingConfigs.getByName("debug")
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    androidComponents {
        onVariants(selector().withBuildType("release")) {
            it.packaging.resources.excludes.apply {
                // Debug metadata
                add("/**/*.version")
                add("/kotlin-tooling-metadata.json")
                // Kotlin debugging (https://github.com/Kotlin/kotlinx.coroutines/issues/2274)
                add("/DebugProbesKt.bin")
                // Reflection symbol list (https://stackoverflow.com/a/41073782/13964629)
                add("/**/*.kotlin_builtins")
            }
        }
    }

    packaging {
        resources {
            // okhttp3 is used by some lib (no cookies so publicsuffixes.gz can be dropped)
            excludes += "/okhttp3/**"

            // Remnants of smali/baksmali lib
            excludes += "/*.properties"
            excludes += "/org/antlr/**"
            excludes += "/com/android/tools/smali/**"
            excludes += "/org/eclipse/jgit/**"

            // bouncycastle
            excludes += "/META-INF/versions/9/OSGI-INF/MANIFEST.MF"
            excludes += "/org/bouncycastle/**"
        }
        jniLibs {
            // x86 is dead
            excludes += "/lib/x86/*.so"

            // Equivalent of AndroidManifest's extractNativeLibs=false
            useLegacyPackaging = false
        }
    }

    compileOptions {
        isCoreLibraryDesugaringEnabled = true
        sourceCompatibility = JavaVersion.VERSION_21
        targetCompatibility = JavaVersion.VERSION_21
    }

    buildFeatures {
        buildConfig = true
        compose = true
    }

    androidResources {
        generateLocaleConfig = true
        // Endcord's five languages; libraries ship many more that the app itself isn't translated to
        localeFilters += listOf("en", "tr", "ru", "es", "fr")
    }

    lint {
        disable += "ModifierParameter"
        disable += "ExtraTranslation"
    }
}

composeCompiler {
    // Temporary workaround for https://youtrack.jetbrains.com/projects/KT/issues/KT-83266/
    // Remove once updated to Kotlin 2.3.10
    includeComposeMappingFile.set(false)
}

kotlin {
    compilerOptions {
        val reportsDir = layout.buildDirectory.asFile.get()
            .resolve("reports").absolutePath

        jvmTarget = JvmTarget.JVM_21
        optIn.addAll(
            "androidx.compose.animation.ExperimentalAnimationApi",
            "androidx.compose.foundation.ExperimentalFoundationApi",
            "androidx.compose.foundation.layout.ExperimentalLayoutApi",
            "androidx.compose.material3.ExperimentalMaterial3Api",
            "kotlin.time.ExperimentalTime",
            "kotlinx.serialization.ExperimentalSerializationApi",
        )
        freeCompilerArgs.addAll(
            "-P", "plugin:androidx.compose.compiler.plugins.kotlin:reportsDestination=${reportsDir}",
            "-XXLanguage:+ExplicitBackingFields",
            "-XXLanguage:+PropertyParamAnnotationDefaultTargetMode", // @StringRes in field parameters of a class warning
        )
    }
}

tasks.withType<JavaCompile> {
    // Disable warnings about obsolete target version
    options.compilerArgs.add("-Xlint:-options")
}

dependencies {
    implementation(libs.bundles.accompanist)
    implementation(libs.bundles.androidx)
    implementation(libs.bundles.coil)
    implementation(libs.bundles.compose)
    implementation(libs.bundles.koin)
    implementation(libs.bundles.ktor)
    implementation(libs.bundles.shizuku)
    implementation(libs.bundles.voyager)

    implementation(libs.compose.ui.tooling.preview)
    debugImplementation(libs.compose.ui.tooling)
    debugImplementation(libs.compose.runtime.tracing)

    implementation(libs.kotlinx.immutable)
    implementation(libs.kotlinx.serialization.json)

    compileOnly(libs.hiddenApi.stub)
    implementation(libs.hiddenApi.refine)
    implementation(libs.hiddenApi.bypass)

    implementation(libs.apksig)
    implementation(libs.axml)
    implementation(libs.bouncycastle)
    implementation(libs.binaryResources)
    implementation(libs.dhizuku.api)
    implementation(libs.diff)
    implementation(libs.microg)
    implementation(libs.smali)
    implementation(libs.baksmali)
    implementation(libs.compose.pipette)
    implementation(libs.compose.shimmer)
    implementation(libs.libsu)
    implementation(libs.zip)

    coreLibraryDesugaring(libs.desugaring)
}

/** Runs a git command for build metadata. Builds outside a git checkout or without a remote simply get no data. */
fun ProviderFactory.execIgnoreCode(vararg command: String): String = try {
    val result = exec {
        commandLine = command.toList()
        isIgnoreExitValue = true
    }

    if (result.result.get().exitValue != 0) "" else result.standardOutput.asText.get().trim()
} catch (_: Exception) {
    ""
}
