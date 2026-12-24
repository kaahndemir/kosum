// Koşum logosu: Meraklı, basamaklı "Koşum" yazısı ve kulüp adı. C++17 / Cairo.
// Kullanım: logo pafta <png>                              üç önerinin karşılaştırması (seçilen: a)
//           logo svg <a|b|c> <yatay|yazi> <renk> <svg>    logo ya da yalnız yazı
//           logo png <a|b|c> <hücre pikseli> <png>        siyah zeminde beyaz yazı
//           logo yol <a|b|c>                              hücre biriminde yol (uygulama/ekran/ikon.js)
#include <cairo.h>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <iostream>
#include <map>
#include <sstream>
#include <stdexcept>
#include <string>
#include <vector>

namespace {
struct Nokta { double x, y; };
using Cokgen = std::vector<Nokta>;
struct Harf { int ust; std::vector<std::string> satir; };  // ust: ilk satırın yukarıdan sırası
struct Takim { double hucre, egim; int ara; std::vector<Harf> harfler; };

// Meraklı'nın 64 birimlik özgün çizimi (dev/kulup-logo, sürüm A).
const std::vector<Cokgen> meraklı{
    {{23,11},{48,15.5},{47.5,18},{50.5,18.5},{50,21},{53,21.5},{52.5,24},{55.5,24.5},{52,42},{49,41.5},{48.5,43},{17,40},{17.5,38},{14,37.5},{15,32},{16.5,32},{20,16},{21.5,16},{22,13.5},{23,13.5}},
    {{24.5,15.5},{43,18.8},{38,38},{19,34.5}},
    {{47,25},{52,26},{51.4,28.5},{46.4,27.5}}, {{46,30},{51,31},{50.4,33.5},{45.4,32.5}}, {{45,35},{50,36},{49.4,38.5},{44.4,37.5}}};
const std::vector<Cokgen> bacaklar{
    {{16,36},{20,36},{20,44},{15,44},{15,47},{12,47},{12,51},{8,51},{8,43},{12,43},{12,40},{16,40}},
    {{24,39},{28,39},{28,47},{25,47},{25,50},{22,50},{22,55},{18,55},{18,47},{21,47},{21,44},{24,44}},
    {{31,40},{35,40},{35,48},{36,48},{36,55},{32,55},{32,51},{31,51}},
    {{38,41},{42,41},{42,46},{44,46},{44,49},{47,49},{47,55},{43,55},{43,52},{40,52},{40,49},{38,49}},
    {{45,40},{49,40},{49,44},{53,44},{53,47},{55,47},{55,52},{51,52},{51,50},{49,50},{49,48},{46,48},{46,45},{45,45}},
    {{25,27},{28.5,27},{28.5,30.5},{25,30.5}}, {{32,27},{35.5,27},{35.5,30.5},{32,30.5}}};

// Harfler hücre hücre çizilir. Köşelerdeki eksik hücre, Meraklı'nın kasasındaki ve bacaklarındaki basamaktır.
const std::vector<Harf> ince{
    {0, {"XX....XX","XX...XXX","XX..XXX.","XX.XXX..","XXXXX...","XXXX....","XXXXX...","XX.XXX..","XX..XXX.","XX...XXX","XX....XX"}},
    {3, {".XXXXX.","XXXXXXX","XX...XX","XX...XX","XX...XX","XX...XX","XXXXXXX",".XXXXX."}},
    {3, {".XXXXX","XXXXXX","XX....","XXXXX.",".XXXXX","....XX","XXXXXX","XXXXX.","..XX..","..XXX.","..XXX."}},
    {3, {"XX...XX","XX...XX","XX...XX","XX...XX","XX...XX","XX...XX","XXXXXXX",".XXXXXX"}},
    {3, {"XXXXXXXXX.","XXXXXXXXXX","XX..XX..XX","XX..XX..XX","XX..XX..XX","XX..XX..XX","XX..XX..XX","XX..XX..XX"}}};
const std::vector<Harf> kalin{
    {0, {"XXX....XXX","XXX...XXXX","XXX..XXXX.","XXX.XXXX..","XXXXXXX...","XXXXXX....","XXXXXX....","XXXXXXX...","XXX.XXXX..","XXX..XXXX.","XXX...XXXX","XXX....XXX"}},
    {3, {".XXXXXXX.","XXXXXXXXX","XXXXXXXXX","XXX...XXX","XXX...XXX","XXX...XXX","XXXXXXXXX","XXXXXXXXX",".XXXXXXX."}},
    {3, {".XXXXXXX","XXXXXXXX","XXX.....","XXXXXXX.","XXXXXXXX",".XXXXXXX",".....XXX","XXXXXXXX","XXXXXXX.","...XXX..","...XXXX.","....XXX."}},
    {3, {"XXX...XXX","XXX...XXX","XXX...XXX","XXX...XXX","XXX...XXX","XXX...XXX","XXXXXXXXX","XXXXXXXXX",".XXXXXXXX"}},
    {3, {"XXXXXXXXXXXX.","XXXXXXXXXXXXX","XXXXXXXXXXXXX","XXX..XXX..XXX","XXX..XXX..XXX","XXX..XXX..XXX","XXX..XXX..XXX","XXX..XXX..XXX","XXX..XXX..XXX"}}};
const std::map<char, Takim> takimlar{{'a',{2.4,0,1,ince}}, {'b',{2.2,0,1,kalin}}, {'c',{2.4,0.19,1,ince}}};

// Dolu hücrelerin dış ve iç kenarları tek çizgide birleşir: küçültünce hücre aralarında iz kalmaz.
std::vector<Cokgen> kenarlar(const Harf& h, int sx) {
    auto dolu=[&](int x,int y){ return y>=0 && y<(int)h.satir.size() && x>=0 && x<(int)h.satir[y].size() && h.satir[y][x]=='X'; };
    using N=std::pair<int,int>;
    std::multimap<N,N> k;
    for (int y=0;y<(int)h.satir.size();++y) for (int x=0;x<(int)h.satir[y].size();++x) if (dolu(x,y)) {
        if (!dolu(x,y-1)) k.insert({{x,y},{x+1,y}});
        if (!dolu(x+1,y)) k.insert({{x+1,y},{x+1,y+1}});
        if (!dolu(x,y+1)) k.insert({{x+1,y+1},{x,y+1}});
        if (!dolu(x-1,y)) k.insert({{x,y+1},{x,y}});
    }
    std::vector<Cokgen> sonuc;
    while (!k.empty()) {
        std::vector<N> yol;
        const N bas=k.begin()->first; N p=bas, yon{0,0};
        do {
            auto [i,son]=k.equal_range(p); auto sec=i;
            // Köşeden değen hücreler ayrı kalsın: önce sağa dönülür.
            for (auto j=i;j!=son;++j) if (yon.first*(j->second.second-p.second)-yon.second*(j->second.first-p.first)>0) sec=j;
            const N s=sec->second, y{s.first-p.first,s.second-p.second};
            if (y!=yon) yol.push_back(p);
            yon=y; k.erase(sec); p=s;
        } while (p!=bas);
        Cokgen c; for (auto& n:yol) c.push_back({double(n.first+sx),double(n.second+h.ust)});
        sonuc.push_back(c);
    }
    return sonuc;
}
struct Yazi { std::vector<Cokgen> yol; double en, taban, alt; };
Yazi yazi(const Takim& t) {
    Yazi s{}; int x=0; int alt=0, taban=t.harfler[0].satir.size();
    for (auto& h:t.harfler) {
        size_t en=0; for (auto& r:h.satir) en=std::max(en,r.size());
        for (auto c:kenarlar(h,x)) { for (auto& n:c) n={(n.x+t.egim*(taban-n.y))*t.hucre,n.y*t.hucre}; s.yol.push_back(c); }
        alt=std::max(alt,h.ust+(int)h.satir.size()); x+=en+t.ara;
    }
    s.en=(x-t.ara+t.egim*taban)*t.hucre; s.taban=taban*t.hucre; s.alt=alt*t.hucre;
    return s;
}
void ekle(cairo_t* c,const std::vector<Cokgen>& v,double x,double y,double o=1) {
    for (auto& p:v) { for (size_t i=0;i<p.size();++i) (i?cairo_line_to:cairo_move_to)(c,x+p[i].x*o,y+p[i].y*o); cairo_close_path(c); }
}
constexpr const char* KULUP="42 İstanbul Yapay Zekâ Kulübü";
// Yatay kilit: solda Meraklı, sağda yazı, altında yazıyla aynı genişlikte kulüp adı.
struct Olcu { double en, boy; };
Olcu yatay(cairo_t* c,const Takim& t) {
    const Yazi y=yazi(t); const double sol=54, ust=0.6;
    ekle(c,meraklı,-8,-11); cairo_set_fill_rule(c,CAIRO_FILL_RULE_EVEN_ODD); cairo_fill(c);
    cairo_set_fill_rule(c,CAIRO_FILL_RULE_WINDING);
    for (auto& b:bacaklar) { ekle(c,{b},-8,-11); cairo_fill(c); }
    ekle(c,y.yol,sol,ust); cairo_fill(c);
    cairo_select_font_face(c,"Inter",CAIRO_FONT_SLANT_NORMAL,CAIRO_FONT_WEIGHT_BOLD);
    cairo_set_font_size(c,10); cairo_text_extents_t e; cairo_text_extents(c,KULUP,&e);
    const double boy=10*y.en/e.width; cairo_set_font_size(c,boy); cairo_text_extents(c,KULUP,&e);
    cairo_move_to(c,sol-e.x_bearing,43.4); cairo_text_path(c,KULUP); cairo_fill(c);
    return {sol+y.en,44};
}
std::string say(double v) { char b[32]; std::snprintf(b,sizeof b,"%.2f",v); std::string s=b; while (s.back()=='0') s.pop_back(); if (s.back()=='.') s.pop_back(); return s=="-0"?"0":s; }
std::string yolMetni(const std::vector<Cokgen>& v,double x=0,double y=0) {
    std::string s; for (auto& p:v) { for (size_t i=0;i<p.size();++i) s+=(i?"L":"M")+say(p[i].x+x)+" "+say(p[i].y+y); s+="Z"; } return s;
}
std::string kulupYolu(const Yazi& y,double sol) {
    auto* s=cairo_recording_surface_create(CAIRO_CONTENT_ALPHA,nullptr); auto* c=cairo_create(s);
    cairo_select_font_face(c,"Inter",CAIRO_FONT_SLANT_NORMAL,CAIRO_FONT_WEIGHT_BOLD);
    cairo_set_font_size(c,100); cairo_text_extents_t e; cairo_text_extents(c,KULUP,&e);
    const double o=y.en/e.width; cairo_move_to(c,-e.x_bearing,0); cairo_text_path(c,KULUP);
    auto* p=cairo_copy_path(c); std::string r; auto n=[&](const cairo_path_data_t& d){ return say(sol+d.point.x*o)+" "+say(43.4+d.point.y*o); };
    for (int i=0;i<p->num_data;i+=p->data[i].header.length) { auto* d=&p->data[i]; switch (d->header.type) {
        case CAIRO_PATH_MOVE_TO: r+="M"+n(d[1]); break; case CAIRO_PATH_LINE_TO: r+="L"+n(d[1]); break;
        case CAIRO_PATH_CURVE_TO: r+="C"+n(d[1])+" "+n(d[2])+" "+n(d[3]); break; case CAIRO_PATH_CLOSE_PATH: r+="Z"; } }
    cairo_path_destroy(p); cairo_destroy(c); cairo_surface_destroy(s); return r;
}
void pafta(const std::string& dosya) {
    const int W=1500,H=1080; auto* s=cairo_image_surface_create(CAIRO_FORMAT_RGB24,W,H); auto* c=cairo_create(s);
    cairo_set_source_rgb(c,1,1,1); cairo_paint(c);
    int r=0; for (auto& cift:takimlar) { const Takim& t=cift.second;
        const double y=r++*360;
        cairo_set_source_rgb(c,0,0,0); cairo_rectangle(c,750,y,750,360); cairo_fill(c);
        for (int k=0;k<2;++k) {
            auto ciz=[&](double x,double yy,double o){ cairo_save(c); cairo_translate(c,x,yy); cairo_scale(c,o,o); cairo_set_source_rgb(c,k,k,k); yatay(c,t); cairo_restore(c); };
            ciz(k*750+50,y+40,3.8); ciz(k*750+50,y+262,64/44.0); ciz(k*750+340,y+275,40/44.0); ciz(k*750+530,y+285,24/44.0);
        }
    }
    if (cairo_surface_write_to_png(s,dosya.c_str())!=CAIRO_STATUS_SUCCESS) throw std::runtime_error("png yazılamadı");
    cairo_destroy(c); cairo_surface_destroy(s);
}
}  // namespace

int main(int n,char** a) try {
    const std::string is=n>1?a[1]:"";
    if (is=="pafta" && n==3) { pafta(a[2]); return 0; }
    if (is=="png" && n==5) {
        Takim t=takimlar.at(a[2][0]); t.hucre=std::stoi(a[3]); const Yazi y=yazi(t);
        auto* s=cairo_image_surface_create(CAIRO_FORMAT_RGB24,std::ceil(y.en),std::ceil(y.alt)); auto* c=cairo_create(s);
        cairo_set_source_rgb(c,1,1,1); ekle(c,y.yol,0,0); cairo_fill(c);
        const bool tamam=cairo_surface_write_to_png(s,a[4])==CAIRO_STATUS_SUCCESS; cairo_destroy(c); cairo_surface_destroy(s);
        if (!tamam) throw std::runtime_error("png yazılamadı"); return 0;
    }
    if (is=="yol" && n==3) { Takim t=takimlar.at(a[2][0]); t.hucre=1; const Yazi y=yazi(t); std::cout<<say(y.en)<<" "<<say(y.alt)<<"\n"<<yolMetni(y.yol)<<"\n"; return 0; }
    if (is=="svg" && n==6) {
        const Yazi y=yazi(takimlar.at(a[2][0])); const bool tam=std::string(a[3])=="yatay"; const double sol=tam?54:0, en=sol+y.en, boy=tam?44:y.alt;
        std::ofstream f(a[5]); std::string bacak; for (auto& b:bacaklar) bacak+=yolMetni({b},-8,-11);
        f<<"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 "<<say(en)<<" "<<say(boy)<<"\" width=\""<<say(en*4)<<"\" height=\""<<say(boy*4)<<"\" fill=\""<<a[4]<<"\"><title>Koşum"<<(tam?", 42 İstanbul Yapay Zekâ Kulübü":"")<<"</title>";
        if (tam) f<<"<path fill-rule=\"evenodd\" d=\""<<yolMetni(meraklı,-8,-11)<<"\"/><path d=\""<<bacak<<"\"/>";
        f<<"<path d=\""<<yolMetni(y.yol,sol,tam?0.6:0)<<"\"/>"; if (tam) f<<"<path d=\""<<kulupYolu(y,sol)<<"\"/>"; f<<"</svg>\n";
        if (!f) throw std::runtime_error("svg yazılamadı"); return 0;
    }
    throw std::runtime_error("kullanım: logo pafta <png> | svg <a|b|c> <yatay|yazi> <renk> <svg> | png <a|b|c> <hücre> <png> | yol <a|b|c>");
} catch (const std::exception& e) { std::cerr<<e.what()<<"\n"; return 1; }
