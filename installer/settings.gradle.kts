@file:Suppress("UnstableApiUsage")

enableFeaturePreview("TYPESAFE_PROJECT_ACCESSORS")

pluginManagement {
    repositories {
        google()
        mavenCentral()
    }
}

dependencyResolutionManagement {
    repositories {
        google()
        mavenCentral()
        // Copies of the libraries only Aliucord's maven has (axml, binary-resources, the libsu fork), so the installer
        // still builds while that maven is down. Taken from next's builds-next maven/, see vendor/README.md
        maven {
            name = "vendored"
            url = rootDir.resolve("vendor/maven").toURI()
        }
        maven {
            name = "aliucord"
            url = uri("https://maven.aliucord.com/releases")
        }
    }
}

rootProject.name = "EndcordInstaller"
include(":app")
