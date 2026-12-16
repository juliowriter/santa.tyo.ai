CREATE TABLE `alerts` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`kind` varchar(48) NOT NULL,
	`message` varchar(1000) NOT NULL,
	`dedupe_key` varchar(191),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `alerts_id` PRIMARY KEY(`id`),
	CONSTRAINT `alerts_dedupe` UNIQUE(`dedupe_key`)
);
--> statement-breakpoint
CREATE TABLE `api_calls` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`provider` varchar(24) NOT NULL,
	`model` varchar(96) NOT NULL,
	`purpose` varchar(32) NOT NULL,
	`prediction_id` varchar(64),
	`status` varchar(16) NOT NULL,
	`cost_usd` decimal(8,4) NOT NULL DEFAULT '0',
	`seconds` decimal(8,2),
	`error` varchar(500),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `api_calls_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `jobs` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`type` varchar(48) NOT NULL,
	`payload` json NOT NULL,
	`run_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`status` enum('pending','running','done','failed') NOT NULL DEFAULT 'pending',
	`attempts` int NOT NULL DEFAULT 0,
	`max_attempts` int NOT NULL DEFAULT 5,
	`locked_until` datetime,
	`last_error` text,
	`dedupe_key` varchar(191),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `jobs_id` PRIMARY KEY(`id`),
	CONSTRAINT `jobs_dedupe` UNIQUE(`dedupe_key`)
);
--> statement-breakpoint
CREATE TABLE `kids` (
	`id` varchar(24) NOT NULL,
	`order_id` varchar(24) NOT NULL,
	`position` smallint NOT NULL,
	`santa` varchar(12) NOT NULL,
	`lang` varchar(2) NOT NULL,
	`name` varchar(40) NOT NULL,
	`spoken` varchar(60) NOT NULL,
	`gender` enum('m','f') NOT NULL DEFAULT 'm',
	`achievement` varchar(32) NOT NULL,
	`status` enum('waiting','queued','rendering','ready','failed') NOT NULL DEFAULT 'waiting',
	`variant` enum('full','voiceover'),
	`video_key` varchar(191),
	`duration_s` decimal(6,2),
	`bunny_guid` varchar(64),
	`bunny_status` enum('none','uploading','processing','ready','failed') NOT NULL DEFAULT 'none',
	`name_clip_id` bigint unsigned,
	`attempts` tinyint NOT NULL DEFAULT 0,
	`error` text,
	`ready_at` datetime,
	`views` int NOT NULL DEFAULT 0,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `kids_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `messages_log` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`order_id` varchar(24),
	`to_addr` varchar(191) NOT NULL,
	`kind` varchar(32) NOT NULL,
	`subject` varchar(300),
	`status` enum('stub','sent','failed') NOT NULL,
	`error` varchar(500),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `messages_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `name_audio` (
	`lang` varchar(2) NOT NULL,
	`pron_key` varchar(64) NOT NULL,
	`audio_key` varchar(191) NOT NULL,
	`preview_key` varchar(191) NOT NULL,
	`duration_s` decimal(6,2),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `name_audio_lang_pron_key_pk` PRIMARY KEY(`lang`,`pron_key`)
);
--> statement-breakpoint
CREATE TABLE `name_clips` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`santa` varchar(12) NOT NULL,
	`lang` varchar(2) NOT NULL,
	`pron_key` varchar(64) NOT NULL,
	`status` enum('rendering','ready','failed') NOT NULL DEFAULT 'rendering',
	`clip_a` varchar(191),
	`clip_b` varchar(191),
	`model` varchar(64),
	`cost_usd` decimal(8,4),
	`uses` int NOT NULL DEFAULT 0,
	`error` text,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `name_clips_id` PRIMARY KEY(`id`),
	CONSTRAINT `name_clips_key` UNIQUE(`santa`,`lang`,`pron_key`)
);
--> statement-breakpoint
CREATE TABLE `orders` (
	`id` varchar(24) NOT NULL,
	`email` varchar(191) NOT NULL,
	`locale` varchar(5) NOT NULL,
	`edition` enum('us','br') NOT NULL,
	`currency` varchar(3) NOT NULL,
	`amount` int NOT NULL,
	`status` enum('pending','paid','expired','failed','refunded') NOT NULL DEFAULT 'pending',
	`stripe_session_id` varchar(191),
	`stripe_payment_intent` varchar(191),
	`gift_to_email` varchar(191),
	`gift_from` varchar(80),
	`gift_note` varchar(300),
	`emailed_at` datetime,
	`paid_at` datetime,
	`ip` varchar(64),
	`country` varchar(2),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `orders_id` PRIMARY KEY(`id`),
	CONSTRAINT `orders_session` UNIQUE(`stripe_session_id`)
);
--> statement-breakpoint
CREATE TABLE `previews` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`device` varchar(64),
	`ip` varchar(64),
	`lang` varchar(2) NOT NULL,
	`name` varchar(60) NOT NULL,
	`result` enum('ok','blocked','limited','error') NOT NULL,
	`reason` varchar(191),
	`cached` tinyint NOT NULL DEFAULT 0,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `previews_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `rate_limits` (
	`rl_key` varchar(191) NOT NULL,
	`count` int NOT NULL DEFAULT 0,
	`expires_at` datetime NOT NULL,
	CONSTRAINT `rate_limits_rl_key` PRIMARY KEY(`rl_key`)
);
--> statement-breakpoint
CREATE TABLE `reports` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`kid_id` varchar(24) NOT NULL,
	`message` varchar(1000) NOT NULL,
	`status` enum('open','done') NOT NULL DEFAULT 'open',
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `reports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `webhook_events` (
	`provider` varchar(16) NOT NULL,
	`event_id` varchar(191) NOT NULL,
	`type` varchar(96) NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `webhook_events_provider_event_id_pk` PRIMARY KEY(`provider`,`event_id`)
);
--> statement-breakpoint
CREATE INDEX `api_calls_day` ON `api_calls` (`created_at`);--> statement-breakpoint
CREATE INDEX `jobs_due` ON `jobs` (`status`,`run_at`);--> statement-breakpoint
CREATE INDEX `kids_order` ON `kids` (`order_id`);--> statement-breakpoint
CREATE INDEX `kids_status` ON `kids` (`status`);--> statement-breakpoint
CREATE INDEX `messages_order` ON `messages_log` (`order_id`);--> statement-breakpoint
CREATE INDEX `orders_email` ON `orders` (`email`);--> statement-breakpoint
CREATE INDEX `orders_status` ON `orders` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `previews_device` ON `previews` (`device`,`created_at`);--> statement-breakpoint
CREATE INDEX `previews_ip` ON `previews` (`ip`,`created_at`);