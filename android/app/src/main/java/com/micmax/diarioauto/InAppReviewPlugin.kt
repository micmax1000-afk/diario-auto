package com.micmax.diarioauto

import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.android.play.core.review.ReviewManagerFactory

/**
 * Plugin nativo per la richiesta di recensione Google Play (In-App Review).
 *
 * Google decide se mostrare davvero la finestra (quote e criteri suoi):
 * qui chiediamo il flusso e lo lanciamo, senza mai bloccare l'app.
 * Lato JS viene chiamato una sola volta, dopo il terzo rifornimento salvato.
 */
@CapacitorPlugin(name = "InAppReview")
class InAppReviewPlugin : Plugin() {

    @PluginMethod
    fun requestReview(call: PluginCall) {
        val activity = activity
        if (activity == null) {
            call.resolve()
            return
        }
        val manager = ReviewManagerFactory.create(activity)
        manager.requestReviewFlow()
            .addOnCompleteListener { task ->
                if (task.isSuccessful) {
                    manager.launchReviewFlow(activity, task.result)
                        .addOnCompleteListener { call.resolve() }
                } else {
                    // Nessuna finestra: non è un errore per l'utente.
                    call.resolve()
                }
            }
    }
}
