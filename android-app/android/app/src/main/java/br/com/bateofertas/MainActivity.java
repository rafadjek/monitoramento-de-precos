package br.com.bateofertas;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // plugin proprio do app: aviso de preco (AvisosPlugin + AvisosWorker)
        registerPlugin(AvisosPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
