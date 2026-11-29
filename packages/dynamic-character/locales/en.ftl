novely-dynamic-character-picker-title-base = Body

novely-dynamic-character-attribute-label =
    { $attribute ->
        [bottoms] Bottoms
        [tops] Tops
       *[other] { $attribute }
    }

novely-dynamic-character-base =
    { $base ->
        [male] Male
        [female] Female
       *[other] { $base }
    }

novely-dynamic-character-variant =
    { $attribute ->
        [bottoms]
            { $variant ->
                [jeans] Jeans
                [shorts] Shorts
               *[other] { $variant }
            }
        [tops]
            { $variant ->
                [pink] Pink t-shirt
                [white] White t-shirt
               *[other] { $variant }
            }
       *[other] { $variant }
    }

novely-dynamic-character-ui-variants = Options
novely-dynamic-character-ui-slides-control = Slides Control
novely-dynamic-character-ui-prev-slide = Previous
novely-dynamic-character-ui-next-slide = Next
novely-dynamic-character-ui-submit = Submit
novely-dynamic-character-ui-buy = Buy
