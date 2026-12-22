# 3B Dinozor Sahnesi — C / OpenGL / GLUT

Yanardağlı bir gün batımı sahnesinde klavyeyle yönetilen, temel 3B şekillerden oluşan animasyonlu bir T-Rex. Bilgisayar Grafikleri dersi ödevi olarak hazırlandı.

![Sahne](ekran/sahne.png)

## Özellikler

| | |
|---|---|
| **Model** | Küre, küp, silindir, koni ve çizgilerden oluşan hiyerarşik T-Rex |
| **Bağımsız parçalar** | Bacaklar, 9 boğumlu kuyruk, çene, baş ve kollar ayrı ayrı hareket eder |
| **Klavye** | Yürüme, dönme, koşma ve zıplama; kaya, ağaç ve lav gölüne çarpma kontrolü |
| **Arka plan** | Gün batımı gökyüzü, lav püskürten yanardağ, dağlar, palmiyeler, lav gölü, uçan pteranodonlar |
| **Aydınlatma** | 4 ışık kaynağı: güneş, yanardağ, gökyüzü ve lav gölü; ayrıca gerçek zamanlı gölge |

| Kükreme | Güneş ve gökyüzü ışıkları kapalı |
|---|---|
| ![Kükreme](ekran/kukreme.png) | ![Işıklar](ekran/isiklar.png) |

## Tuşlar

| Tuş | İşlev |
|---|---|
| Yön tuşları | Yürü / dön |
| `R` | Koşmayı aç-kapat |
| `Z` | Zıpla |
| `Boşluk` | Kükre |
| `Q` / `E` | Başı çevir |
| `T` | Kuyruğu salla |
| `F` | Kolları salla |
| `A` / `D` | Kamerayı döndür |
| `W` / `S` | Kamerayı yakınlaştır / uzaklaştır |
| `1`–`4` | Güneş, yanardağ, gökyüzü ve lav gölü ışıklarını aç-kapat |
| `H` | Yardım yazısını gizle |
| `ESC` | Çıkış |

## Derleme

Tek bir kaynak dosyadan oluşur: [`dinozor.c`](dinozor.c). Gereken tek kütüphane GLUT'tur (freeglut önerilir); doku veya başka bir dış dosya kullanılmaz.

**Visual Studio:** Boş bir C++ projesine `dinozor.c` dosyasını ekleyin. freeglut'un `include` ve `lib` klasörlerini proje ayarlarına tanıtın, `freeglut.dll` dosyasını da proje klasörüne kopyalayın.

**MinGW / MSYS2:**
```sh
gcc dinozor.c -o dinozor -lfreeglut -lopengl32 -lglu32
```

**Linux:**
```sh
gcc dinozor.c -o dinozor -lglut -lGLU -lGL -lm
```
