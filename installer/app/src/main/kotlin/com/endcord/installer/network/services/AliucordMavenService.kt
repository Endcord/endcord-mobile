package com.endcord.installer.network.services

import android.util.Log
import com.endcord.installer.BuildConfig
import com.endcord.installer.di.cacheControl
import com.endcord.installer.network.utils.*
import io.ktor.client.request.header
import io.ktor.client.request.url
import io.ktor.http.*

class AliucordMavenService(private val http: HttpService) {
    /**
     * The latest Aliuhook version, from the Aliucord maven, or from the mirror when the Aliucord maven can't be reached.
     */
    suspend fun getAliuhookVersion(force: Boolean = false): ApiResponse<SemVer> {
        var response: ApiResponse<SemVer>? = null

        for (maven in MAVEN_URLS) {
            response = getAliuhookVersion(maven, force)
            if (response is ApiResponse.Success) return response

            Log.w(BuildConfig.TAG, "No Aliuhook version from $maven, trying the next maven")
        }

        return response!!
    }

    private suspend fun getAliuhookVersion(maven: String, force: Boolean): ApiResponse<SemVer> {
        val metadataResponse = http.request<String> {
            url("$maven/com/aliucord/Aliuhook/maven-metadata.xml")

            if (!force) {
                cacheControl(CacheControl.MaxAge(maxAgeSeconds = 60 * 30)) // 30 min
            } else {
                header(HttpHeaders.CacheControl, "no-cache")
            }
        }

        return metadataResponse.transform {
            val versionString = "<release>(.+?)</release>".toRegex()
                .find(it)
                ?.groupValues?.get(1)
                ?: return ApiResponse.Error(ApiError(HttpStatusCode.OK, "No version in the aliuhook artifact metadata"))

            SemVer.parseOrNull(versionString)
                ?: return ApiResponse.Error(ApiError(HttpStatusCode.OK, "Invalid latest aliuhook version!"))
        }
    }

    /**
     * Where to download an Aliuhook build from, in the order to try them.
     */
    fun getAliuhookUrls(version: SemVer): List<String> =
        MAVEN_URLS.map { "$it/com/aliucord/Aliuhook/$version/Aliuhook-$version.aar" }

    companion object {
        val MAVEN_URLS = listOf(BuildConfig.MAVEN_URL, BuildConfig.MAVEN_MIRROR_URL)
    }
}
