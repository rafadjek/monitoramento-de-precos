package br.com.bateofertas;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.ByteArrayOutputStream;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.NumberFormat;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Confere os avisos de preco com o app fechado. Baixa so os pedacos data/avisos/N.json dos produtos com aviso
 * (gerados pelo build-site com o mesmo calculo do site) e notifica quando o menor preco, nos mercados da regiao
 * escolhida, fica igual ou abaixo do valor pedido. Nao repete: so avisa de novo se baixar mais, ou se subir e voltar.
 */
public class AvisosWorker extends Worker {
    static final String CANAL = "avisos-preco";

    public AvisosWorker(@NonNull Context ctx, @NonNull WorkerParameters params) {
        super(ctx, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context ctx = getApplicationContext();
        SharedPreferences sp = ctx.getSharedPreferences(AvisosPlugin.PREFS, Context.MODE_PRIVATE);
        try {
            JSONObject dados = new JSONObject(sp.getString(AvisosPlugin.DADOS, "{}"));
            JSONArray avisos = dados.optJSONArray("avisos");
            if (avisos == null || avisos.length() == 0) return Result.success();
            String base = dados.optString("base", "https://bate-ofertas.pages.dev/");
            if (!base.endsWith("/")) base += "/";
            Set<String> mercados = new HashSet<>();
            JSONArray ms = dados.optJSONArray("mercados");
            if (ms != null) for (int i = 0; i < ms.length(); i++) mercados.add(ms.getString(i));

            Map<Integer, JSONObject> pedacos = new HashMap<>();
            SharedPreferences.Editor ed = sp.edit();
            Set<String> vivos = new HashSet<>();
            for (int i = 0; i < avisos.length(); i++) {
              // cada aviso conferido sozinho: um aviso com campo faltando ou um pedaço que sumiu do site não pode
              // calar todos os outros (antes, o primeiro erro encerrava a conferência inteira; 12/12/2026)
              try {
                JSONObject a = avisos.getJSONObject(i);
                String g = a.getString("g");
                vivos.add("avisado:" + g);
                int shard = a.getInt("shard");
                if (!pedacos.containsKey(shard)) {
                    try {
                        pedacos.put(shard, new JSONObject(baixar(base + "data/avisos/" + shard + ".json")));
                    } catch (FileNotFoundException e) {
                        pedacos.put(shard, new JSONObject()); // pedaço não existe mais (site mudou a divisão): pula
                    }
                }
                JSONArray its = pedacos.get(shard).optJSONArray(g);
                if (its == null) continue; // produto saiu dos mercados (ou mudou de id: o site corrige ao abrir)
                // cada item: [preco da embalagem, preco de cada unidade, mercado]; o aviso diz qual o site mostrava
                int col = a.optBoolean("unidade", false) ? 1 : 0;
                double menor = Double.MAX_VALUE;
                String onde = "";
                for (int k = 0; k < its.length(); k++) {
                    JSONArray it = its.getJSONArray(k);
                    if (it.length() < 3) continue;
                    String m = it.getString(2);
                    if (!mercados.isEmpty() && !mercados.contains(m)) continue;
                    double v = it.getDouble(col);
                    if (v < menor) { menor = v; onde = m; }
                }
                if (menor == Double.MAX_VALUE) continue;
                double alvo = a.getDouble("alvo");
                String chave = "avisado:" + g;
                if (menor <= alvo + 1e-9) {
                    float ja = sp.getFloat(chave, -1f);
                    if (ja < 0 || menor < ja - 1e-6) {
                        notificar(ctx, g, a.getString("nome"), menor, onde, alvo);
                        ed.putFloat(chave, (float) menor);
                    }
                } else {
                    ed.remove(chave); // subiu de novo: quando voltar a baixar, avisa outra vez
                }
              } catch (JSONException e) {
                // aviso ou pedaço malformado: segue para o próximo
              }
            }
            for (String k : sp.getAll().keySet()) if (k.startsWith("avisado:") && !vivos.contains(k)) ed.remove(k);
            ed.apply();
            return Result.success();
        } catch (IOException e) {
            return Result.retry(); // sem internet ou site fora do ar: o Android tenta de novo mais tarde
        } catch (JSONException e) {
            return Result.success();
        }
    }

    private static String baixar(String endereco) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(endereco).openConnection();
        c.setConnectTimeout(20000);
        c.setReadTimeout(30000);
        c.setRequestProperty("Cache-Control", "no-cache");
        try {
            int st = c.getResponseCode();
            if (st == 404) throw new FileNotFoundException(endereco);
            if (st != 200) throw new IOException("HTTP " + st);
            try (InputStream in = c.getInputStream()) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[16384];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                return out.toString(StandardCharsets.UTF_8.name());
            }
        } finally {
            c.disconnect();
        }
    }

    private static void notificar(Context ctx, String g, String nome, double preco, String mercado, double alvo) {
        NotificationManagerCompat nm = NotificationManagerCompat.from(ctx);
        if (!nm.areNotificationsEnabled()) return;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel canal = new NotificationChannel(CANAL, "Avisos de preço", NotificationManager.IMPORTANCE_DEFAULT);
            canal.setDescription("Quando um produto chega no preço que você escolheu");
            ctx.getSystemService(NotificationManager.class).createNotificationChannel(canal);
        }
        NumberFormat brl = NumberFormat.getCurrencyInstance(new Locale("pt", "BR"));
        String texto = brl.format(preco) + " no " + mercado + ". Você pediu aviso até " + brl.format(alvo) + ".";
        Intent abrir = new Intent(ctx, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, g.hashCode(), abrir, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CANAL)
            .setSmallIcon(R.drawable.ic_aviso)
            .setColor(0xFF0A7A3A)
            .setContentTitle("Baixou: " + nome)
            .setContentText(texto)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(texto))
            .setContentIntent(pi)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT);
        try {
            nm.notify(g.hashCode(), b.build());
        } catch (SecurityException e) {
            // licenca de notificacao retirada: nada a fazer
        }
    }
}
