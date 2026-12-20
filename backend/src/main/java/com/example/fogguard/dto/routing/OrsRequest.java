package com.example.fogguard.dto.routing;

import java.util.List;

public record OrsRequest(

        List<List<Double>> coordinates

) {}