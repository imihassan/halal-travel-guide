import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { WebView as RNWebView } from 'react-native-webview';

// Typed loosely: the WebView class types lag behind React 19's.
const WebView = RNWebView as any;
import { TILE_URL } from '@/lib/config';
import type { PlacesMapProps } from './PlacesMap.types';

/**
 * Native map: Leaflet + OpenStreetMap tiles inside a WebView.
 * No Google/Apple map API key is needed, and it looks the same as the web version.
 */
const html = (lat: number, lon: number, zoom: number) => `<!doctype html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{margin:0;height:100%}</style></head><body><div id="m"></div><script>
var map=L.map('m',{zoomControl:false}).setView([${lat},${lon}],${zoom});
L.tileLayer(${JSON.stringify(TILE_URL)},{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(map);
var layer=L.layerGroup().addTo(map), you=null;
function send(o){window.ReactNativeWebView.postMessage(JSON.stringify(o));}
map.on('click',function(e){send({type:'pick',lat:e.latlng.lat,lon:e.latlng.lng});});
window.setData=function(d){
  layer.clearLayers();
  d.markers.forEach(function(m){
    L.circleMarker([m.lat,m.lon],{radius:m.key===d.selected?11:8,color:'#fff',weight:2,fillColor:m.color,fillOpacity:.95})
      .bindTooltip(m.title,{direction:'top'}).on('click',function(){send({type:'select',key:m.key});}).addTo(layer);
  });
  if(you){map.removeLayer(you);you=null;}
  if(d.you){you=L.circleMarker([d.you.lat,d.you.lon],{radius:7,color:'#fff',weight:3,fillColor:'#2f6fed',fillOpacity:1}).addTo(map);}
};
window.setCenter=function(lat,lon,z){map.setView([lat,lon],z);};
send({type:'ready'});
</script></body></html>`;

export default function PlacesMap({ center, markers, selectedKey, onSelect, onPick, you, zoom = 14 }: PlacesMapProps) {
  const ref = useRef<any>(null);
  const ready = useRef(false);
  const first = useRef({ ...center, zoom });

  const push = () => {
    if (!ready.current) return;
    ref.current?.injectJavaScript(`window.setData(${JSON.stringify({ markers, selected: selectedKey ?? null, you: you ?? null })});true;`);
  };

  useEffect(push, [markers, selectedKey, you]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (ready.current) ref.current?.injectJavaScript(`window.setCenter(${center.lat},${center.lon},${zoom});true;`);
  }, [center.lat, center.lon, zoom]);

  return (
    <View style={{ flex: 1 }}>
      <WebView
        ref={ref}
        originWhitelist={['*']}
        source={{ html: html(first.current.lat, first.current.lon, first.current.zoom), baseUrl: 'https://localhost' }}
        onMessage={(e: { nativeEvent: { data: string } }) => {
          const msg = JSON.parse(e.nativeEvent.data);
          if (msg.type === 'ready') {
            ready.current = true;
            push();
          } else if (msg.type === 'select') onSelect?.(msg.key);
          else if (msg.type === 'pick') onPick?.({ lat: msg.lat, lon: msg.lon });
        }}
        style={{ flex: 1 }}
      />
    </View>
  );
}
