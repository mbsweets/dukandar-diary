package io.github.mbsweets.dukandardiary;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;

/**
 * वेब ऐप से "ddshare://" लिंक आता है: फ़ोन नंबर, संदेश और रसीद/बिल की फ़ोटो (base64 JPEG)।
 * यह फ़ोटो + संदेश को सीधे उसी ग्राहक की WhatsApp चैट में भेजने के लिए खोल देता है; दुकानदार बस Send दबाता है।
 * WhatsApp न मिले या चैट न खुले तो फ़ोन की सामान्य शेयर-सूची।
 */
public class ShareActivity extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        try { send(getIntent()); } catch (Exception e) { /* कुछ न खुले तो चुपचाप वापस ऐप में */ }
        finish();
    }

    private boolean has(String pkg) {
        try { getPackageManager().getPackageInfo(pkg, 0); return true; } catch (PackageManager.NameNotFoundException e) { return false; }
    }

    private void send(Intent in) throws Exception {
        String phone = in.getStringExtra("phone"), text = in.getStringExtra("text"), img = in.getStringExtra("img");
        if (phone != null) phone = phone.replaceAll("\\D", "");
        if (phone != null && phone.length() == 10) phone = "91" + phone;
        Intent s = new Intent(Intent.ACTION_SEND);
        s.setType("text/plain");
        if (text != null) s.putExtra(Intent.EXTRA_TEXT, text);
        if (img != null && !img.isEmpty()) {
            int c = img.indexOf(',');
            byte[] by = Base64.decode(c >= 0 ? img.substring(c + 1) : img, Base64.DEFAULT);
            if (by.length > 0 && by.length < 3_000_000) {
                File dir = new File(getCacheDir(), "dd_share");
                dir.mkdirs();
                boolean png = by.length > 3 && (by[0] & 0xff) == 0x89 && by[1] == 'P' && by[2] == 'N' && by[3] == 'G';
                File f = new File(dir, png ? "hisab.png" : "hisab.jpg");
                try (FileOutputStream o = new FileOutputStream(f)) { o.write(by); }
                Uri u = FileProvider.getUriForFile(this, getString(R.string.providerAuthority), f);
                s.setType(png ? "image/png" : "image/jpeg");
                s.putExtra(Intent.EXTRA_STREAM, u);
                s.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            }
        }
        // WhatsApp Business पहले (दुकानदार अक्सर वही चलाते हैं), फिर सामान्य WhatsApp
        String pkg = has("com.whatsapp.w4b") ? "com.whatsapp.w4b" : has("com.whatsapp") ? "com.whatsapp" : null;
        if (pkg != null) {
            Intent w = new Intent(s);
            w.setPackage(pkg);
            if (phone != null && phone.length() >= 11) w.putExtra("jid", phone + "@s.whatsapp.net"); // सीधे उसी ग्राहक की चैट
            try { startActivity(w); return; } catch (Exception e) { /* नीचे शेयर-सूची */ }
        }
        startActivity(Intent.createChooser(s, null));
    }
}
