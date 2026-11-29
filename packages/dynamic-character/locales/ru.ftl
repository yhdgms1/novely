novely-dynamic-character-picker-title-base = Тело

novely-dynamic-character-attribute-label =
    { $attribute ->
        [bottoms] Низ
        [tops] Верх
       *[other] { $attribute }
    }

novely-dynamic-character-base =
    { $base ->
        [male] Мужчина
        [female] Женщина
       *[other] { $base }
    }

novely-dynamic-character-variant =
    { $attribute ->
        [bottoms]
            { $variant ->
                [jeans] Джинсы
                [shorts] Шорты
               *[other] { $variant }
            }
        [tops]
            { $variant ->
                [pink] Розовая футболка
                [white] Белая футболка
               *[other] { $variant }
            }
       *[other] { $variant }
    }

novely-dynamic-character-ui-variants = Варианты
novely-dynamic-character-ui-slides-control = Управление вариантами
novely-dynamic-character-ui-prev-slide = Назад
novely-dynamic-character-ui-next-slide = Далее
novely-dynamic-character-ui-submit = Подтвердить
novely-dynamic-character-ui-buy = Купить
