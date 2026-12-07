package br.com.bateofertas;

import android.Manifest;
import android.content.Context;
import android.os.Build;
import androidx.core.app.NotificationManagerCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;

/**
 * Ponte do site (app/src/native.ts) para o aviso de preco.
 * salvar: guarda a lista de avisos e os mercados da regiao; agenda a conferencia (AvisosWorker) a cada 12 h, com internet.
 * pedirLicenca: Android 13+ pergunta uma vez se o app pode mostrar notificacao.
 */
@CapacitorPlugin(
    name = "Avisos",
    permissions = { @Permission(alias = "notificacoes", strings = { Manifest.permission.POST_NOTIFICATIONS }) }
)
public class AvisosPlugin extends Plugin {
    static final String PREFS = "avisos";
    static final String DADOS = "dados";
    static final String TAREFA = "conferir-avisos";

    @PluginMethod
    public void salvar(PluginCall call) {
        Context ctx = getContext();
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(DADOS, call.getData().toString()).apply();
        JSONArray lista = call.getData().optJSONArray("avisos");
        agendar(ctx, lista != null && lista.length() > 0);
        call.resolve();
    }

    static void agendar(Context ctx, boolean ligar) {
        WorkManager wm = WorkManager.getInstance(ctx);
        if (!ligar) {
            wm.cancelUniqueWork(TAREFA);
            return;
        }
        Constraints c = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        PeriodicWorkRequest req = new PeriodicWorkRequest.Builder(AvisosWorker.class, 12, TimeUnit.HOURS)
            .setConstraints(c)
            .build();
        wm.enqueueUniquePeriodicWork(TAREFA, ExistingPeriodicWorkPolicy.KEEP, req);
    }

    /** so confere, sem perguntar */
    @PluginMethod
    public void licenca(PluginCall call) {
        responder(call);
    }

    @PluginMethod
    public void pedirLicenca(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("notificacoes") == PermissionState.GRANTED) {
            responder(call);
            return;
        }
        requestPermissionForAlias("notificacoes", call, "licencaRespondida");
    }

    @PermissionCallback
    private void licencaRespondida(PluginCall call) {
        responder(call);
    }

    private void responder(PluginCall call) {
        JSObject r = new JSObject();
        r.put("ok", NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
        call.resolve(r);
    }
}
