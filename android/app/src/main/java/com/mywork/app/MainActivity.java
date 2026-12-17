package com.mywork.app;
import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.net.Uri;
import android.webkit.*;
import android.view.WindowInsets;
import java.io.IOException;
public class MainActivity extends Activity {
 private WebView web;
 private ValueCallback<Uri[]> chooser;
 @Override public void onCreate(Bundle b) {
  super.onCreate(b); web=new WebView(this); setContentView(web);
  web.setOnApplyWindowInsetsListener((v,i)->{ if(android.os.Build.VERSION.SDK_INT>=30){android.graphics.Insets a=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.ime());v.setPadding(a.left,a.top,a.right,a.bottom);}return i; });
  WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  web.setWebViewClient(new WebViewClient(){
   @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
    Uri url=r.getUrl();
    if(!"https://appassets.androidplatform.net".equals(url.getScheme()+"://"+url.getAuthority()))return null;
    String path=url.getPath();
    if(path!=null && path.matches("/assets/[a-zA-Z0-9_-]+[.](html|js|css|json|svg)")){
     String mime=path.endsWith(".js")?"application/javascript":path.endsWith(".svg")?"image/svg+xml":path.endsWith(".json")?"application/json":path.endsWith(".css")?"text/css":"text/html";
     try{return new WebResourceResponse(mime,"UTF-8",getAssets().open(path.substring(8)));}catch(IOException ignored){}
    }
    return new WebResourceResponse("text/plain","UTF-8",null);
   }
   @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){Uri u=r.getUrl();if("https".equals(u.getScheme())&&"appassets.androidplatform.net".equals(u.getHost()))return false;if("https".equals(u.getScheme())){try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception ignored){}}return true;}
  });
  web.setWebChromeClient(new WebChromeClient(){@Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> c,FileChooserParams p){if(chooser!=null)chooser.onReceiveValue(null);chooser=c;try{startActivityForResult(p.createIntent(),42);return true;}catch(Exception e){chooser=null;c.onReceiveValue(null);return true;}}});
  openApp(getIntent());
 }
 @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);openApp(intent);}
 private void openApp(Intent intent){
  Uri uri=intent.getData();
  String code=uri!=null && "com.mywork.app".equals(uri.getScheme()) && "auth".equals(uri.getHost())?uri.getQueryParameter("code"):null;
  web.loadUrl("https://appassets.androidplatform.net/assets/index.html"+(code==null?"":"?code="+Uri.encode(code)));
 }
 @Override protected void onActivityResult(int req,int result,Intent data){super.onActivityResult(req,result,data);if(req==42&&chooser!=null){chooser.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));chooser=null;}}
 @Override public void onBackPressed(){if(web.canGoBack())web.goBack();else web.evaluateJavascript("(()=>{const d=document.querySelector('dialog[open]');if(d){d.close();return true}return false})()",r->{if(!"true".equals(r))super.onBackPressed();});}
}
