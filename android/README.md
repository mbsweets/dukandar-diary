# Play Store ऐप (Trusted Web Activity)

यह फ़ोल्डर सिर्फ़ Play Store वाली ऐप फ़ाइल (.aab) बनाने के लिए है। ऐप खुलने पर लाइव वेब ऐप
https://mbsweets.github.io/dukandar-diary/ को पूरी स्क्रीन में चलाता है, इसलिए वेब ऐप में जो बदलाव लाइव होगा
वह Play वाले ऐप में अपने-आप आ जाएगा। नया .aab सिर्फ़ तब चाहिए जब आइकन, नाम या Android की सेटिंग बदले
(हर बार versionCode 1 बढ़ाएँ)।

- बनता कहाँ है: GitHub Actions (`.github/workflows/android.yml`), बिना signing के।
- signing: upload key इस repo में **नहीं** है (repo सबके लिए खुला है)। key प्रोजेक्ट फ़ाइलों में अलग रखी है।
- पता बार छिपाने के लिए https://mbsweets.github.io/.well-known/assetlinks.json चाहिए।
