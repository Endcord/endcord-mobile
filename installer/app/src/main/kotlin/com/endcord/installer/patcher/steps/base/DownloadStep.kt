package com.endcord.installer.patcher.steps.base

import android.content.Context
import android.util.Log
import android.widget.Toast
import androidx.annotation.CallSuper
import androidx.compose.runtime.Stable
import com.endcord.installer.R
import com.endcord.installer.manager.download.IDownloadManager
import com.endcord.installer.manager.download.KtorDownloadManager
import com.endcord.installer.patcher.StepRunner
import com.endcord.installer.patcher.steps.StepGroup
import com.endcord.installer.util.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.koin.core.component.KoinComponent
import org.koin.core.component.inject
import java.io.File
import kotlin.coroutines.cancellation.CancellationException

@Stable
abstract class DownloadStep<IVersion> : Step(), KoinComponent {
    private val context: Context by inject()
    private val downloader: KtorDownloadManager by inject()

    /**
     * The version of the file that is/will be downloaded.
     * The return type is dynamic as different dependencies have varying version formats.
     */
    abstract fun getVersion(container: StepRunner): IVersion

    /**
     * The remote url to be downloaded to the [getStoredFile].
     */
    abstract fun getRemoteUrl(container: StepRunner): String

    /**
     * Every url the file can be downloaded from, in the order to try them: the next is only tried when downloading from
     * the one before it fails. The download is verified the same way whichever url it came from.
     */
    open fun getRemoteUrls(container: StepRunner): List<String> = listOf(getRemoteUrl(container))

    /**
     * Target path to store the download in. If this file already exists at the time
     * of execution, then the cached version is used and the step is marked as skipped.
     */
    abstract fun getStoredFile(container: StepRunner): File

    /**
     * Verify that the download completely successfully without errors.
     * @throws Throwable If verification fails.
     */
    @CallSuper
    open suspend fun verify(container: StepRunner) {
        val file = getStoredFile(container)

        if (!file.exists())
            throw Error("Downloaded file is missing!")
        if (file.length() <= 0)
            throw Error("Downloaded file is empty!")
    }

    override val group = StepGroup.Download

    override suspend fun execute(container: StepRunner) {
        val version = getVersion(container)
        val file = getStoredFile(container)
        val urls = getRemoteUrls(container)

        container.log("Checking if file cached: ${file.absolutePath}")
        if (file.exists()) {
            container.log("File exists, verifying...")

            try {
                verify(container)
                state = StepState.Skipped
                container.log("File verified, skipping download")
                return
            } catch (t: Throwable) {
                file.delete()
                container.log("Verification error: " + Log.getStackTraceString(t))
                container.log("File failed verification, deleting and redownloading")
            }
        }

        var result: IDownloadManager.Result? = null
        for ((index, url) in urls.withIndex()) {
            if (index > 0) container.log("Download failed: $result, trying the next url")

            container.log("Downloading file version: $version at url: $url")
            var lastLogProgress = 0f
            result = downloader.download(url, file) { newProgress ->
                progress = newProgress ?: -1f

                newProgress?.let { newProgress ->
                    if (newProgress > lastLogProgress + 0.1f) {
                        container.log("Download progress: ${(newProgress * 100.0).toPrecision(0)}% after ${getDuration()}ms")
                    }
                    @Suppress("AssignedValueIsNeverRead") // incorrect
                    lastLogProgress = newProgress
                }
            }

            if (result !is IDownloadManager.Result.Error) break
        }

        checkNotNull(result) { "No url to download from" }
        when (result) {
            is IDownloadManager.Result.Cancelled -> {
                state = StepState.Error
                container.log("Download cancelled!")
            }

            is IDownloadManager.Result.Success -> {
                container.log("Successfully downloaded file, verifying...")

                try {
                    verify(container)
                } catch (e: CancellationException) {
                    file.delete()
                    throw e
                } catch (t: Throwable) {
                    mainThread { context.showToast(R.string.installer_dl_verify_fail) }
                    container.log("Failed to verify file, deleting...")
                    file.delete()
                    throw t
                }

                container.log("Verified downloaded file")
            }

            is IDownloadManager.Result.Error -> {
                withContext(Dispatchers.Main) {
                    val toastText = result.getLocalizedReason(context)
                        ?: context.getString(R.string.downloader_err_unknown)

                    Toast.makeText(context, toastText, Toast.LENGTH_LONG).show()
                }

                container.log("Failed to download file")
                throw Error("Failed to download: $result")
            }
        }
    }
}
