package com.example.fogguard;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class FogguardApplication {

	public static void main(String[] args) {
		SpringApplication.run(FogguardApplication.class, args);
	}

}
