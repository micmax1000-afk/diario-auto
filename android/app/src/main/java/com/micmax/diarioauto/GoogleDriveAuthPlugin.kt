package com.micmax.diarioauto

import android.app.Activity
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.android.gms.auth.GoogleAuthUtil
import com.google.android.gms.auth.UserRecoverableAuthException
import com.google.android.gms.auth.api.signin.GoogleSignIn
import com.google.android.gms.auth.api.signin.GoogleSignInAccount
import com.google.android.gms.auth.api.signin.GoogleSignInClient
import com.google.android.gms.auth.api.signin.GoogleSignInOptions
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.common.api.Scope

/**
 * Plugin nativo per l'accesso a Google Drive dall'app — sostituisce il
 * login basato su popup web (Google Identity Services, in driveBackup.ts),
 * che Google blocca attivamente dentro le WebView native per motivi di
 * sicurezza (mostra "Questo browser o app potrebbe non essere sicura/o").
 *
 * Importante: qui serve un OAuth Client ID di tipo "Android" nella Google
 * Cloud Console (diverso da quello "Web" usato dal vecchio flusso), con
 * registrati il nome del pacchetto (com.micmax.diarioauto) e l'impronta
 * SHA-1 del certificato di firma — sia quello di debug che, più avanti,
 * quello di release. Vedi GOOGLE_DRIVE_SETUP.md.
 *
 * Il resto del codice di driveBackup.ts (carica/elenca/scarica i backup
 * via REST API con fetch()) resta invariato: quelle sono semplici chiamate
 * HTTP con un token Bearer, non toccate dal blocco di Google sulle WebView
 * — qui serve solo procurare quel token in modo diverso.
 */
@CapacitorPlugin(name = "GoogleDriveAuth")
class GoogleDriveAuthPlugin : Plugin() {

    // drive.file: l'app vede solo i file che crea lei stessa — stesso
    // permesso minimo già usato dal vecchio flusso web.
    private val driveScope = "https://www.googleapis.com/auth/drive.file"

    private fun signInClient(): GoogleSignInClient {
        val options = GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
            .requestEmail()
            .requestScopes(Scope(driveScope))
            .build()
        return GoogleSignIn.getClient(context, options)
    }

    /** Account già collegato in precedenza, se c'è — per riconnettersi senza mostrare di nuovo la schermata di accesso. */
    private fun lastSignedInAccount(): GoogleSignInAccount? {
        val account = GoogleSignIn.getLastSignedInAccount(context) ?: return null
        val hasScope = GoogleSignIn.hasPermissions(account, Scope(driveScope))
        return if (hasScope) account else null
    }

    @PluginMethod
    fun getAccessToken(call: PluginCall) {
        val existing = lastSignedInAccount()
        if (existing != null) {
            resolveToken(call, existing)
            return
        }
        // Modalità silenziosa (backup automatico): mai aprire la schermata di accesso Google.
        if (call.getBoolean("interactive", true) == false) {
            call.reject("Accesso a Google Drive non ancora fatto", "not_signed_in")
            return
        }
        startActivityForResult(call, signInClient().signInIntent, "handleSignInResult")
    }

    @ActivityCallback
    private fun handleSignInResult(call: PluginCall, result: ActivityResult) {
        // Non basta resultCode: anche gli errori veri (es. DEVELOPER_ERROR,
        // codice 10, quando la firma dell'app non e' registrata nel client
        // OAuth Android) tornano con RESULT_CANCELED. Il codice vero sta
        // nell'ApiException dentro l'intent: va letto sempre, altrimenti
        // un errore di configurazione sembra un annullamento dell'utente.
        try {
            val account = GoogleSignIn.getSignedInAccountFromIntent(result.data).result
            resolveToken(call, account)
        } catch (e: ApiException) {
            when (e.statusCode) {
                // 10 = DEVELOPER_ERROR: pacchetto/SHA-1 non registrati.
                10 -> call.reject("Firma dell'app non registrata per Google Drive", "developer_error", e)
                // 12501 = l'utente ha davvero annullato la scelta account.
                12501 -> call.reject("Accesso annullato", "cancelled", e)
                // 7 = rete non disponibile.
                7 -> call.reject("Rete non disponibile", "network", e)
                else -> {
                    if (result.resultCode != Activity.RESULT_OK) {
                        call.reject("Accesso annullato", "cancelled", e)
                    } else {
                        call.reject("Autenticazione Google fallita (${e.statusCode})", "auth_failed", e)
                    }
                }
            }
        }
    }

    /**
     * GoogleAuthUtil.getToken fa una chiamata di rete: va eseguita fuori dal thread principale.
     * Si risponde direttamente dal thread (Capacitor lo consente): con l'app in secondo piano
     * `activity` può essere nulla e la risposta non arriverebbe mai, bloccando il backup automatico.
     */
    private fun resolveToken(call: PluginCall, account: GoogleSignInAccount) {
        Thread {
            try {
                val android = account.account
                if (android == null) {
                    call.reject("Account Google non disponibile", "not_signed_in")
                    return@Thread
                }
                val token = GoogleAuthUtil.getToken(context, android, "oauth2:$driveScope")
                val ret = JSObject()
                ret.put("accessToken", token)
                ret.put("email", account.email ?: "")
                call.resolve(ret)
            } catch (e: UserRecoverableAuthException) {
                // Serve di nuovo il consenso dell'utente (permesso revocato o scaduto).
                call.reject("Serve un nuovo consenso per Google Drive", "not_signed_in", e)
            } catch (e: com.google.android.gms.auth.GoogleAuthException) {
                // DEVELOPER_ERROR puo' uscire anche qui, al momento del token.
                if (e.message?.contains("DEVELOPER_ERROR") == true) {
                    call.reject("Firma dell'app non registrata per Google Drive", "developer_error", e)
                } else {
                    call.reject("Impossibile ottenere l'accesso a Google Drive", "network", e)
                }
            } catch (e: Exception) {
                call.reject("Impossibile ottenere l'accesso a Google Drive", "network", e)
            }
        }.start()
    }

    /** Il token in cache di Google può risultare scaduto (Drive risponde 401): lo si scarta per averne uno nuovo. */
    @PluginMethod
    fun clearToken(call: PluginCall) {
        val token = call.getString("token")
        if (token == null) {
            call.resolve()
            return
        }
        Thread {
            try {
                GoogleAuthUtil.clearToken(context, token)
            } catch (e: Exception) {
            }
            call.resolve()
        }.start()
    }

    @PluginMethod
    fun signOut(call: PluginCall) {
        signInClient().signOut().addOnCompleteListener { call.resolve() }
    }
}
