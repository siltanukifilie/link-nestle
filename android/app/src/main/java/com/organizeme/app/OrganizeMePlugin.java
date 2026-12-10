package com.organizeme.app;

import android.app.Activity;
import android.content.Intent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import java.io.*;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "OrganizeMe")
public class OrganizeMePlugin extends Plugin {
    private JSObject pending;
    @Override public void load() { capture(getActivity().getIntent()); }
    private void capture(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        if (text == null) return;
        pending = new JSObject();
        pending.put("text", text.toString());
        pending.put("title", intent.getStringExtra(Intent.EXTRA_SUBJECT));
        intent.removeExtra(Intent.EXTRA_TEXT);
        notifyListeners("shareReceived", new JSObject());
    }
    @Override protected void handleOnNewIntent(Intent intent) { capture(intent); }
    @PluginMethod public void takeShare(PluginCall call) {
        JSObject result = pending == null ? new JSObject() : pending;
        pending = null;
        call.resolve(result);
    }
    @PluginMethod public void saveBackup(PluginCall call) {
        if (call.getString("data") == null) { call.reject("Missing backup"); return; }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, "OrganizeMe-backup.json");
        startActivityForResult(call, intent, "backupSaved");
    }
    @ActivityCallback private void backupSaved(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.resolve(new JSObject().put("cancelled", true)); return;
        }
        try (OutputStream out = getContext().getContentResolver().openOutputStream(result.getData().getData(), "wt")) {
            if (out == null) throw new IOException("Cannot open file");
            out.write(call.getString("data", "").getBytes(StandardCharsets.UTF_8));
            call.resolve(new JSObject().put("cancelled", false));
        } catch (Exception e) { call.reject("Could not save backup", e); }
    }
    @PluginMethod public void openBackup(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        startActivityForResult(call, intent, "backupOpened");
    }
    @ActivityCallback private void backupOpened(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.resolve(new JSObject().put("cancelled", true)); return;
        }
        try (InputStream in = getContext().getContentResolver().openInputStream(result.getData().getData());
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            if (in == null) throw new IOException("Cannot open file");
            byte[] buffer = new byte[8192]; int count;
            while ((count = in.read(buffer)) != -1) {
                if (out.size() + count > 10 * 1024 * 1024) throw new IOException("Backup exceeds 10 MB");
                out.write(buffer, 0, count);
            }
            call.resolve(new JSObject().put("data", out.toString("UTF-8")));
        } catch (Exception e) { call.reject("Could not read backup (maximum 10 MB)", e); }
    }
}
