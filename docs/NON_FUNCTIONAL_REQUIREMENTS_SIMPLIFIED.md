# Analiza wymagań niefunkcjonalnych (wersja uproszczona)

Poniżej znajdują się dwa warianty opracowania podrozdziału do pracy dyplomowej na podstawie specyfikacji aplikacji **Nidavellir — Silnik Gier Paragrafowych**:
- **Wariant 1 (Zwięzła lista punktowa)** — dokładnie w układzie z podanego wzorca, gotowa do bezpośredniego wklejenia do rozdziału analitycznego.
- **Wariant 2 (Lista z podziałem na obszary jakościowe)** — nieco szersza wersja pogrupowana tematycznie, nadal pozbawiona niskopoziomowych szczegółów implementacyjnych i nazw plików kodu.

---

## Wariant 1: Zwięzła lista punktowa (wzorzec bezpośredni)

### Analiza wymagań niefunkcjonalnych

W tym podrozdziale zostaną dokładnie określone wymagania niefunkcjonalne aplikacji desktopowej, definiując kryteria dotyczące jej niezawodności, wydajności oraz innych aspektów, które wpływają istotnie na jakość działania i komfort obsługi programu:

- Aplikacja powinna być intuicyjna, przejrzysta i łatwa w nawigacji, zapewniając czytelny podział obszaru roboczego na wizualną mapę fabuły, edytor tekstu oraz panele boczne;
- Interfejs użytkownika powinien być utrzymany w spójnej, ciemnej stylistyce zmniejszającej zmęczenie wzroku podczas wielogodzinnej pracy redakcyjnej oraz dostosowywać się płynnie do różnych rozdzielczości ekranu (od `800×600` wzwyż);
- Najważniejsze operacje edycyjne, nawigacyjne i testowe powinny być dostępne za pomocą intuicyjnych skrótów klawiszowych, przyspieszających codzienną pracę autora;
- Aplikacja powinna być wielojęzyczna (obsługując język polski, angielski oraz niemiecki) i umożliwiać natychmiastową zmianę języka interfejsu bez konieczności ponownego uruchamiania programu;
- Mechanizmy pełnotekstowego wyszukiwania oraz filtrowania elementów świata gry powinny być efektywne, zapewniając szybkie i trafne wyniki nawet w rozbudowanych projektach;
- Aplikacja powinna zachowywać płynność działania, szybki czas zapisu i odczytu oraz wysoką responsywność interfejsu zarówno przy mniejszych opowieściach, jak i przy dużych projektach liczących tysiące paragrafów;
- Operacje automatycznej numeracji paragrafów, aktualizacji powiązań między elementami oraz weryfikacji spójności grafu fabularnego powinny wykonywać się w czasie rzeczywistym, bez zauważalnych przestojów w pracy użytkownika;
- Aplikacja powinna działać w pełni lokalnie w trybie *offline* — tworzenie, edycja, testowanie oraz eksport książki nie wymagają połączenia z Internetem (dostęp do sieci wykorzystywany jest wyłącznie opcjonalnie podczas przeglądania internetowego katalogu czcionek);
- Program nie wymaga zakładania konta ani logowania, zapewniając pełną prywatność danych przechowywanych wyłącznie na dysku użytkownika;
- Aplikacja powinna gwarantować bezpieczeństwo i integralność danych projektowych poprzez bezpieczny zapis plików na dysku, opcjonalny zapis automatyczny (autozapis) oraz ostrzeganie użytkownika przed przypadkową utratą niezapisanych zmian przy zamykaniu okna;
- System powinien chronić kluczowe elementy struktury gry (takie jak węzeł początkowy `START`) przed przypadkowym usunięciem oraz zabezpieczać projekt przed zaimportowaniem plików nieobsługiwanych lub przekraczających dopuszczalny rozmiar (`20 MB` dla pojedynczej grafiki);
- Dane projektowe oraz wygenerowane publikacje powinny wykorzystywać otwarte, powszechnie obsługiwane formaty plików (`PDF`, `DOCX`, `ZIP`, `HTML`, `CSV`, `JSON`, `Markdown`), co zapewnia łatwe przenoszenie projektów między komputerami i brak uzależnienia od zamkniętego formatu zapisu;
- Aplikacja będzie darmowa dla każdego użytkownika i udostępniana w postaci gotowego instalatora dla systemu operacyjnego Windows (`x64`), bazując wyłącznie na komponentach o otwartych, permisywnych licencjach.

---

## Wariant 2: Ustrukturyzowany opis według kryteriów jakościowych

### Analiza wymagań niefunkcjonalnych

W niniejszym podrozdziale określono wymagania niefunkcjonalne projektowanej aplikacji desktopowej **Nidavellir — Silnik Gier Paragrafowych**. Definiują one standardy jakościowe w zakresie użyteczności, wydajności, niezawodności, bezpieczeństwa oraz przenośności systemu, które bezpośrednio wpływają na komfort i bezpieczeństwo pracy autora gry paragrafowej.

#### 1. Użyteczność i ergonomia pracy
- **Intuicyjność i przejrzystość interfejsu:** układ aplikacji powinien być czytelny i łatwy w opanowaniu, umożliwiając szybkie przełączanie pomiędzy wizualnym grafem powiązań a pełnoekranowym edytorem tekstu oraz swobodne zwijanie paneli bocznych.
- **Ergonomiczny motyw wizualny i skalowalność okna:** program powinien wykorzystywać nowoczesny, ciemny motyw graficzny ograniczający zmęczenie wzroku podczas pisania oraz poprawnie dopasowywać układ elementów do ekranów o różnych proporcjach.
- **Obsługa skrótów klawiszowych:** wszystkie kluczowe funkcje (zapis, otwieranie, eksport, wyszukiwanie, walidacja fabuły, symulator rozgrywki oraz formatowanie tekstu) powinny być dostępne z poziomu klawiatury.
- **Wielojęzyczność (internacjonalizacja):** aplikacja powinna obsługiwać trzy wersje językowe interfejsu (polską, angielską i niemiecką), a przełączenie języka powinno odbywać się dynamicznie bez restartu programu.
- **Wygoda testowania autorskiego:** wbudowany symulator rozgrywki powinien pozwalać autorowi na swobodne sprawdzanie wszystkich ścieżek fabularnych (nawet przy niespełnionych warunkach wyboru), cofanie kroków oraz natychmiastowy przeskok do wybranego paragrafu.

#### 2. Wydajność i szybkość działania
- **Wysoka responsywność przy dużych projektach:** aplikacja powinna płynnie obsługiwać zarówno standardowe gry książkowe (do `1 000` paragrafów), jak i bardzo rozbudowane projekty (do `10 000` paragrafów), bez zawieszania okna roboczego.
- **Efektywne wyszukiwanie i filtrowanie:** wbudowana wyszukiwarka pełnotekstowa powinna zwracać posortowane wyniki natychmiast w trakcie wpisywania zapytania przez użytkownika.
- **Szybka analiza i numeracja struktury:** algorytmy sprawdzania poprawności fabuły (wykrywające m.in. ślepe zaułki, pętle i odizolowane wątki) oraz automatycznego numerowania paragrafów powinny działać błyskawicznie także przy złożonych i gęstych sieciach połączeń.

#### 3. Niezawodność i bezpieczeństwo danych
- **Ochrona przed utratą postępów pracy:** program powinien wykrywać niezapisane zmiany przy próbie zamknięcia aplikacji lub przełączenia projektu i wyświetlać okno z możliwością zapisu pracy; dodatkowo użytkownik może włączyć automatyczny zapis w tle.
- **Bezpieczny zapis i kopie zapasowe:** zapisywanie plików projektu powinno być odporne na nagłe przerwanie operacji dyskowych, a pełny projekt wraz z ilustracjami można w każdej chwili spakować do archiwum `.zip` i odtworzyć na innym urządzeniu.
- **Kontrola spójności i poprawności zasobów:** aplikacja powinna blokować przypadkowe usunięcie węzła początkowego przygody, weryfikować poprawność wczytywanych projektów oraz kontrolować format (`PNG`, `JPG`, `JPEG`, `WEBP`, `SVG`, `GIF`) i maksymalny rozmiar (`20 MB`) importowanych ilustracji.
- **Izolacja i bezpieczeństwo dostępu do dysku:** operacje na plikach powinny być ściśle ograniczone do folderu wybranego projektu, co chroni system operacyjny użytkownika przed przypadkową modyfikacją plików spoza obszaru roboczego.

#### 4. Dostępność, praca offline i wymagania środowiskowe
- **Praca w trybie *offline*:** aplikacja nie wymaga stałego dostępu do Internetu — wszystkie funkcje projektowania, walidacji, obróbki obrazów, testowania i generowania książki działają w pełni lokalnie na komputerze użytkownika (połączenie sieciowe jest opcjonalne i służy jedynie do pobierania dodatkowych czcionek internetowych).
- **Brak kont użytkowników i bezpłatny dostęp:** aplikacja jest całkowicie darmowa i nie wymaga rejestracji ani logowania.
- **Otwarte formaty eksportu i przenośność:** gotowe dzieła oraz zestawienia danych można eksportować do powszechnie używanych formatów (`PDF`, `DOCX`, `ZIP`, `HTML`, `CSV`, `JSON`, `Markdown`), a sam program jest dystrybuowany jako prosty w obsłudze instalator dla systemu Windows (`64-bit`).
