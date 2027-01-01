-- MySQL dump 10.13  Distrib 9.7.4, for Win64 (x86_64)
--
-- Host: localhost    Database: ky_dao_tranh_hung
-- ------------------------------------------------------
-- Server version	9.7.4

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Current Database: `ky_dao_tranh_hung`
--

CREATE DATABASE /*!32312 IF NOT EXISTS*/ `ky_dao_tranh_hung` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;

USE `ky_dao_tranh_hung`;

--
-- Table structure for table `chat_messages`
--

DROP TABLE IF EXISTS `chat_messages`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `chat_messages` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `room_id` bigint unsigned NOT NULL,
  `match_id` bigint unsigned DEFAULT NULL,
  `sender_user_id` bigint unsigned NOT NULL,
  `message_text` text NOT NULL,
  `sent_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  KEY `idx_chat_room_sent` (`room_id`,`sent_at`),
  KEY `idx_chat_match_sent` (`match_id`,`sent_at`),
  KEY `idx_chat_sender_sent` (`sender_user_id`,`sent_at`),
  CONSTRAINT `fk_chat_match` FOREIGN KEY (`match_id`) REFERENCES `matches` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_chat_room` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_chat_sender` FOREIGN KEY (`sender_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `chat_messages`
--

LOCK TABLES `chat_messages` WRITE;
/*!40000 ALTER TABLE `chat_messages` DISABLE KEYS */;
INSERT INTO `chat_messages` VALUES (1,28,NULL,2,'Xin chao! Day la tin nhan thu nghiem.','2026-11-29 14:07:08.959628'),(2,28,NULL,3,'aa','2026-11-29 14:25:54.257088'),(3,28,NULL,2,'thua đi con trai của bố','2026-11-29 14:26:13.138698'),(4,28,NULL,3,'ok con trai','2026-11-29 14:26:18.798661'),(5,29,NULL,2,'hi','2026-11-29 16:46:27.295143'),(6,30,NULL,3,'nhìn nứng quá','2026-11-30 19:14:18.763967'),(7,30,NULL,2,'dạ]','2026-11-30 19:14:23.274738'),(8,32,NULL,3,'cc','2026-11-30 20:31:30.078892');
/*!40000 ALTER TABLE `chat_messages` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `friendships`
--

DROP TABLE IF EXISTS `friendships`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `friendships` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_low_id` bigint unsigned NOT NULL,
  `user_high_id` bigint unsigned NOT NULL,
  `requested_by_user_id` bigint unsigned NOT NULL,
  `friendship_status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_friendships_user_pair` (`user_low_id`,`user_high_id`),
  KEY `fk_friendships_user_high` (`user_high_id`),
  KEY `idx_friendships_status` (`friendship_status`),
  KEY `idx_friendships_requester` (`requested_by_user_id`),
  CONSTRAINT `fk_friendships_requester` FOREIGN KEY (`requested_by_user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_friendships_user_high` FOREIGN KEY (`user_high_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_friendships_user_low` FOREIGN KEY (`user_low_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `friendships`
--

LOCK TABLES `friendships` WRITE;
/*!40000 ALTER TABLE `friendships` DISABLE KEYS */;
INSERT INTO `friendships` VALUES (1,2,3,2,'ACCEPTED','2026-11-30 19:45:32.183829','2026-11-30 19:45:51.092458'),(2,2,4,4,'ACCEPTED','2026-11-30 21:58:26.189980','2026-11-30 21:58:35.919619');
/*!40000 ALTER TABLE `friendships` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `matches`
--

DROP TABLE IF EXISTS `matches`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `matches` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `room_id` bigint unsigned NOT NULL,
  `red_user_id` bigint unsigned NOT NULL,
  `black_user_id` bigint unsigned NOT NULL,
  `match_status` varchar(20) NOT NULL DEFAULT 'PLAYING',
  `current_turn` varchar(5) NOT NULL DEFAULT 'RED',
  `initial_time_seconds` int unsigned NOT NULL,
  `increment_seconds` int unsigned NOT NULL DEFAULT '0',
  `red_remaining_ms` bigint unsigned NOT NULL,
  `black_remaining_ms` bigint unsigned NOT NULL,
  `board_state` json NOT NULL,
  `winner_user_id` bigint unsigned DEFAULT NULL,
  `end_reason` varchar(30) DEFAULT NULL,
  `move_count` int unsigned NOT NULL DEFAULT '0',
  `started_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `turn_started_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `last_move_at` datetime(6) DEFAULT NULL,
  `ended_at` datetime(6) DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `red_rematch_requested` tinyint(1) NOT NULL DEFAULT '0',
  `black_rematch_requested` tinyint(1) NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  KEY `idx_matches_room_status` (`room_id`,`match_status`),
  KEY `idx_matches_red_user` (`red_user_id`),
  KEY `idx_matches_black_user` (`black_user_id`),
  KEY `idx_matches_winner` (`winner_user_id`),
  KEY `idx_matches_status_started` (`match_status`,`started_at`),
  CONSTRAINT `fk_matches_black_user` FOREIGN KEY (`black_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_matches_red_user` FOREIGN KEY (`red_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_matches_room` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_matches_winner` FOREIGN KEY (`winner_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_matches_end_reason` CHECK (((`end_reason` is null) or (`end_reason` in (_utf8mb4'CHECKMATE',_utf8mb4'TIMEOUT',_utf8mb4'RESIGNATION',_utf8mb4'DRAW_AGREEMENT',_utf8mb4'NO_LEGAL_MOVE',_utf8mb4'ABORTED',_utf8mb4'DISCONNECT',_utf8mb4'REPETITION',_utf8mb4'PERPETUAL_CHECK',_utf8mb4'MOVE_LIMIT')))),
  CONSTRAINT `chk_matches_status` CHECK ((`match_status` in (_utf8mb4'PLAYING',_utf8mb4'RED_WON',_utf8mb4'BLACK_WON',_utf8mb4'DRAW',_utf8mb4'ABORTED'))),
  CONSTRAINT `chk_matches_turn` CHECK ((`current_turn` in (_utf8mb4'RED',_utf8mb4'BLACK')))
) ENGINE=InnoDB AUTO_INCREMENT=28 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `matches`
--

LOCK TABLES `matches` WRITE;
/*!40000 ALTER TABLE `matches` DISABLE KEYS */;
INSERT INTO `matches` VALUES (20,26,2,3,'BLACK_WON','RED',600,0,0,586452,'[[{\"id\": \"black-rook-0\", \"type\": \"rook\", \"color\": \"black\", \"label\": \"車\"}, {\"id\": \"black-horse-1\", \"type\": \"horse\", \"color\": \"black\", \"label\": \"馬\"}, {\"id\": \"black-elephant-2\", \"type\": \"elephant\", \"color\": \"black\", \"label\": \"象\"}, {\"id\": \"black-advisor-3\", \"type\": \"advisor\", \"color\": \"black\", \"label\": \"士\"}, {\"id\": \"black-general-4\", \"type\": \"general\", \"color\": \"black\", \"label\": \"將\"}, {\"id\": \"black-advisor-5\", \"type\": \"advisor\", \"color\": \"black\", \"label\": \"士\"}, {\"id\": \"black-elephant-6\", \"type\": \"elephant\", \"color\": \"black\", \"label\": \"象\"}, {\"id\": \"black-horse-7\", \"type\": \"horse\", \"color\": \"black\", \"label\": \"馬\"}, {\"id\": \"black-rook-8\", \"type\": \"rook\", \"color\": \"black\", \"label\": \"車\"}], [null, null, null, null, null, null, null, null, null], [null, null, null, null, {\"id\": \"black-cannon-1\", \"type\": \"cannon\", \"color\": \"black\", \"label\": \"砲\"}, null, null, {\"id\": \"black-cannon-7\", \"type\": \"cannon\", \"color\": \"black\", \"label\": \"砲\"}, null], [{\"id\": \"black-soldier-0\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-2\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-4\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-6\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-8\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}], [null, null, null, null, null, null, null, null, null], [null, null, null, null, null, null, null, null, null], [{\"id\": \"red-soldier-0\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-2\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-4\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-6\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-8\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}], [null, null, null, null, {\"id\": \"red-cannon-1\", \"type\": \"cannon\", \"color\": \"red\", \"label\": \"炮\"}, null, null, {\"id\": \"red-cannon-7\", \"type\": \"cannon\", \"color\": \"red\", \"label\": \"炮\"}, null], [null, null, null, null, null, null, null, null, null], [{\"id\": \"red-rook-0\", \"type\": \"rook\", \"color\": \"red\", \"label\": \"俥\"}, {\"id\": \"red-horse-1\", \"type\": \"horse\", \"color\": \"red\", \"label\": \"傌\"}, {\"id\": \"red-elephant-2\", \"type\": \"elephant\", \"color\": \"red\", \"label\": \"相\"}, {\"id\": \"red-advisor-3\", \"type\": \"advisor\", \"color\": \"red\", \"label\": \"仕\"}, {\"id\": \"red-general-4\", \"type\": \"general\", \"color\": \"red\", \"label\": \"帥\"}, {\"id\": \"red-advisor-5\", \"type\": \"advisor\", \"color\": \"red\", \"label\": \"仕\"}, {\"id\": \"red-elephant-6\", \"type\": \"elephant\", \"color\": \"red\", \"label\": \"相\"}, {\"id\": \"red-horse-7\", \"type\": \"horse\", \"color\": \"red\", \"label\": \"傌\"}, {\"id\": \"red-rook-8\", \"type\": \"rook\", \"color\": \"red\", \"label\": \"俥\"}]]',3,'TIMEOUT',2,'2026-11-28 21:10:49.687710','2026-11-28 21:11:09.470175','2026-11-28 21:11:09.470175','2026-11-28 21:21:04.074925','2026-11-28 21:10:49.687710','2026-11-28 21:21:04.081220',0,0),(21,27,2,3,'BLACK_WON','RED',600,0,0,600000,'[[{\"id\": \"black-rook-0\", \"type\": \"rook\", \"color\": \"black\", \"label\": \"車\"}, {\"id\": \"black-horse-1\", \"type\": \"horse\", \"color\": \"black\", \"label\": \"馬\"}, {\"id\": \"black-elephant-2\", \"type\": \"elephant\", \"color\": \"black\", \"label\": \"象\"}, {\"id\": \"black-advisor-3\", \"type\": \"advisor\", \"color\": \"black\", \"label\": \"士\"}, {\"id\": \"black-general-4\", \"type\": \"general\", \"color\": \"black\", \"label\": \"將\"}, {\"id\": \"black-advisor-5\", \"type\": \"advisor\", \"color\": \"black\", \"label\": \"士\"}, {\"id\": \"black-elephant-6\", \"type\": \"elephant\", \"color\": \"black\", \"label\": \"象\"}, {\"id\": \"black-horse-7\", \"type\": \"horse\", \"color\": \"black\", \"label\": \"馬\"}, {\"id\": \"black-rook-8\", \"type\": \"rook\", \"color\": \"black\", \"label\": \"車\"}], [null, null, null, null, null, null, null, null, null], [null, {\"id\": \"black-cannon-1\", \"type\": \"cannon\", \"color\": \"black\", \"label\": \"砲\"}, null, null, null, null, null, {\"id\": \"black-cannon-7\", \"type\": \"cannon\", \"color\": \"black\", \"label\": \"砲\"}, null], [{\"id\": \"black-soldier-0\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-2\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-4\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-6\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-8\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}], [null, null, null, null, null, null, null, null, null], [null, null, null, null, null, null, null, null, null], [{\"id\": \"red-soldier-0\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-2\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-4\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-6\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-8\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}], [null, {\"id\": \"red-cannon-1\", \"type\": \"cannon\", \"color\": \"red\", \"label\": \"炮\"}, null, null, null, null, null, {\"id\": \"red-cannon-7\", \"type\": \"cannon\", \"color\": \"red\", \"label\": \"炮\"}, null], [null, null, null, null, null, null, null, null, null], [{\"id\": \"red-rook-0\", \"type\": \"rook\", \"color\": \"red\", \"label\": \"俥\"}, {\"id\": \"red-horse-1\", \"type\": \"horse\", \"color\": \"red\", \"label\": \"傌\"}, {\"id\": \"red-elephant-2\", \"type\": \"elephant\", \"color\": \"red\", \"label\": \"相\"}, {\"id\": \"red-advisor-3\", \"type\": \"advisor\", \"color\": \"red\", \"label\": \"仕\"}, {\"id\": \"red-general-4\", \"type\": \"general\", \"color\": \"red\", \"label\": \"帥\"}, {\"id\": \"red-advisor-5\", \"type\": \"advisor\", \"color\": \"red\", \"label\": \"仕\"}, {\"id\": \"red-elephant-6\", \"type\": \"elephant\", \"color\": \"red\", \"label\": \"相\"}, {\"id\": \"red-horse-7\", \"type\": \"horse\", \"color\": \"red\", \"label\": \"傌\"}, {\"id\": \"red-rook-8\", \"type\": \"rook\", \"color\": \"red\", \"label\": \"俥\"}]]',3,'TIMEOUT',0,'2026-11-29 13:43:13.776092','2026-11-29 13:43:13.776092',NULL,'2026-11-29 13:53:13.805504','2026-11-29 13:43:13.780618','2026-11-29 13:53:13.807491',0,0),(22,28,2,3,'BLACK_WON','RED',600,0,0,600000,'[[{\"id\": \"black-rook-0\", \"type\": \"rook\", \"color\": \"black\", \"label\": \"車\"}, {\"id\": \"black-horse-1\", \"type\": \"horse\", \"color\": \"black\", \"label\": \"馬\"}, {\"id\": \"black-elephant-2\", \"type\": \"elephant\", \"color\": \"black\", \"label\": \"象\"}, {\"id\": \"black-advisor-3\", \"type\": \"advisor\", \"color\": \"black\", \"label\": \"士\"}, {\"id\": \"black-general-4\", \"type\": \"general\", \"color\": \"black\", \"label\": \"將\"}, {\"id\": \"black-advisor-5\", \"type\": \"advisor\", \"color\": \"black\", \"label\": \"士\"}, {\"id\": \"black-elephant-6\", \"type\": \"elephant\", \"color\": \"black\", \"label\": \"象\"}, {\"id\": \"black-horse-7\", \"type\": \"horse\", \"color\": \"black\", \"label\": \"馬\"}, {\"id\": \"black-rook-8\", \"type\": \"rook\", \"color\": \"black\", \"label\": \"車\"}], [null, null, null, null, null, null, null, null, null], [null, {\"id\": \"black-cannon-1\", \"type\": \"cannon\", \"color\": \"black\", \"label\": \"砲\"}, null, null, null, null, null, {\"id\": \"black-cannon-7\", \"type\": \"cannon\", \"color\": \"black\", \"label\": \"砲\"}, null], [{\"id\": \"black-soldier-0\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-2\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-4\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-6\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-8\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}], [null, null, null, null, null, null, null, null, null], [null, null, null, null, null, null, null, null, null], [{\"id\": \"red-soldier-0\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-2\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-4\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-6\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-8\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}], [null, {\"id\": \"red-cannon-1\", \"type\": \"cannon\", \"color\": \"red\", \"label\": \"炮\"}, null, null, null, null, null, {\"id\": \"red-cannon-7\", \"type\": \"cannon\", \"color\": \"red\", \"label\": \"炮\"}, null], [null, null, null, null, null, null, null, null, null], [{\"id\": \"red-rook-0\", \"type\": \"rook\", \"color\": \"red\", \"label\": \"俥\"}, {\"id\": \"red-horse-1\", \"type\": \"horse\", \"color\": \"red\", \"label\": \"傌\"}, {\"id\": \"red-elephant-2\", \"type\": \"elephant\", \"color\": \"red\", \"label\": \"相\"}, {\"id\": \"red-advisor-3\", \"type\": \"advisor\", \"color\": \"red\", \"label\": \"仕\"}, {\"id\": \"red-general-4\", \"type\": \"general\", \"color\": \"red\", \"label\": \"帥\"}, {\"id\": \"red-advisor-5\", \"type\": \"advisor\", \"color\": \"red\", \"label\": \"仕\"}, {\"id\": \"red-elephant-6\", \"type\": \"elephant\", \"color\": \"red\", \"label\": \"相\"}, {\"id\": \"red-horse-7\", \"type\": \"horse\", \"color\": \"red\", \"label\": \"傌\"}, {\"id\": \"red-rook-8\", \"type\": \"rook\", \"color\": \"red\", \"label\": \"俥\"}]]',3,'TIMEOUT',0,'2026-11-29 14:26:05.987698','2026-11-29 14:26:05.987698',NULL,'2026-11-29 14:36:06.744902','2026-11-29 14:26:05.991708','2026-11-29 14:36:06.748902',0,0),(23,29,3,2,'BLACK_WON','RED',600,0,0,600000,'[[{\"id\": \"black-rook-0\", \"type\": \"rook\", \"color\": \"black\", \"label\": \"車\"}, {\"id\": \"black-horse-1\", \"type\": \"horse\", \"color\": \"black\", \"label\": \"馬\"}, {\"id\": \"black-elephant-2\", \"type\": \"elephant\", \"color\": \"black\", \"label\": \"象\"}, {\"id\": \"black-advisor-3\", \"type\": \"advisor\", \"color\": \"black\", \"label\": \"士\"}, {\"id\": \"black-general-4\", \"type\": \"general\", \"color\": \"black\", \"label\": \"將\"}, {\"id\": \"black-advisor-5\", \"type\": \"advisor\", \"color\": \"black\", \"label\": \"士\"}, {\"id\": \"black-elephant-6\", \"type\": \"elephant\", \"color\": \"black\", \"label\": \"象\"}, {\"id\": \"black-horse-7\", \"type\": \"horse\", \"color\": \"black\", \"label\": \"馬\"}, {\"id\": \"black-rook-8\", \"type\": \"rook\", \"color\": \"black\", \"label\": \"車\"}], [null, null, null, null, null, null, null, null, null], [null, {\"id\": \"black-cannon-1\", \"type\": \"cannon\", \"color\": \"black\", \"label\": \"砲\"}, null, null, null, null, null, {\"id\": \"black-cannon-7\", \"type\": \"cannon\", \"color\": \"black\", \"label\": \"砲\"}, null], [{\"id\": \"black-soldier-0\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-2\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-4\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-6\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-8\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}], [null, null, null, null, null, null, null, null, null], [null, null, null, null, null, null, null, null, null], [{\"id\": \"red-soldier-0\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-2\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-4\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-6\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-8\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}], [null, {\"id\": \"red-cannon-1\", \"type\": \"cannon\", \"color\": \"red\", \"label\": \"炮\"}, null, null, null, null, null, {\"id\": \"red-cannon-7\", \"type\": \"cannon\", \"color\": \"red\", \"label\": \"炮\"}, null], [null, null, null, null, null, null, null, null, null], [{\"id\": \"red-rook-0\", \"type\": \"rook\", \"color\": \"red\", \"label\": \"俥\"}, {\"id\": \"red-horse-1\", \"type\": \"horse\", \"color\": \"red\", \"label\": \"傌\"}, {\"id\": \"red-elephant-2\", \"type\": \"elephant\", \"color\": \"red\", \"label\": \"相\"}, {\"id\": \"red-advisor-3\", \"type\": \"advisor\", \"color\": \"red\", \"label\": \"仕\"}, {\"id\": \"red-general-4\", \"type\": \"general\", \"color\": \"red\", \"label\": \"帥\"}, {\"id\": \"red-advisor-5\", \"type\": \"advisor\", \"color\": \"red\", \"label\": \"仕\"}, {\"id\": \"red-elephant-6\", \"type\": \"elephant\", \"color\": \"red\", \"label\": \"相\"}, {\"id\": \"red-horse-7\", \"type\": \"horse\", \"color\": \"red\", \"label\": \"傌\"}, {\"id\": \"red-rook-8\", \"type\": \"rook\", \"color\": \"red\", \"label\": \"俥\"}]]',2,'TIMEOUT',0,'2026-11-29 16:30:44.226180','2026-11-29 16:30:44.226180',NULL,'2026-11-29 16:40:44.303471','2026-11-29 16:30:44.226180','2026-11-29 16:46:20.119878',1,1),(24,29,3,2,'BLACK_WON','RED',600,0,0,600000,'[[{\"id\": \"black-rook-0\", \"type\": \"rook\", \"color\": \"black\", \"label\": \"車\"}, {\"id\": \"black-horse-1\", \"type\": \"horse\", \"color\": \"black\", \"label\": \"馬\"}, {\"id\": \"black-elephant-2\", \"type\": \"elephant\", \"color\": \"black\", \"label\": \"象\"}, {\"id\": \"black-advisor-3\", \"type\": \"advisor\", \"color\": \"black\", \"label\": \"士\"}, {\"id\": \"black-general-4\", \"type\": \"general\", \"color\": \"black\", \"label\": \"將\"}, {\"id\": \"black-advisor-5\", \"type\": \"advisor\", \"color\": \"black\", \"label\": \"士\"}, {\"id\": \"black-elephant-6\", \"type\": \"elephant\", \"color\": \"black\", \"label\": \"象\"}, {\"id\": \"black-horse-7\", \"type\": \"horse\", \"color\": \"black\", \"label\": \"馬\"}, {\"id\": \"black-rook-8\", \"type\": \"rook\", \"color\": \"black\", \"label\": \"車\"}], [null, null, null, null, null, null, null, null, null], [null, {\"id\": \"black-cannon-1\", \"type\": \"cannon\", \"color\": \"black\", \"label\": \"砲\"}, null, null, null, null, null, {\"id\": \"black-cannon-7\", \"type\": \"cannon\", \"color\": \"black\", \"label\": \"砲\"}, null], [{\"id\": \"black-soldier-0\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-2\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-4\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-6\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-8\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}], [null, null, null, null, null, null, null, null, null], [null, null, null, null, null, null, null, null, null], [{\"id\": \"red-soldier-0\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-2\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-4\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-6\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-8\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}], [null, {\"id\": \"red-cannon-1\", \"type\": \"cannon\", \"color\": \"red\", \"label\": \"炮\"}, null, null, null, null, null, {\"id\": \"red-cannon-7\", \"type\": \"cannon\", \"color\": \"red\", \"label\": \"炮\"}, null], [null, null, null, null, null, null, null, null, null], [{\"id\": \"red-rook-0\", \"type\": \"rook\", \"color\": \"red\", \"label\": \"俥\"}, {\"id\": \"red-horse-1\", \"type\": \"horse\", \"color\": \"red\", \"label\": \"傌\"}, {\"id\": \"red-elephant-2\", \"type\": \"elephant\", \"color\": \"red\", \"label\": \"相\"}, {\"id\": \"red-advisor-3\", \"type\": \"advisor\", \"color\": \"red\", \"label\": \"仕\"}, {\"id\": \"red-general-4\", \"type\": \"general\", \"color\": \"red\", \"label\": \"帥\"}, {\"id\": \"red-advisor-5\", \"type\": \"advisor\", \"color\": \"red\", \"label\": \"仕\"}, {\"id\": \"red-elephant-6\", \"type\": \"elephant\", \"color\": \"red\", \"label\": \"相\"}, {\"id\": \"red-horse-7\", \"type\": \"horse\", \"color\": \"red\", \"label\": \"傌\"}, {\"id\": \"red-rook-8\", \"type\": \"rook\", \"color\": \"red\", \"label\": \"俥\"}]]',2,'TIMEOUT',0,'2026-11-29 16:46:20.129909','2026-11-29 16:46:20.129909',NULL,'2026-11-29 16:56:20.732413','2026-11-29 16:46:20.129909','2026-11-29 17:08:50.517666',1,1),(25,29,3,2,'BLACK_WON','RED',600,0,0,600000,'[[{\"id\": \"black-rook-0\", \"type\": \"rook\", \"color\": \"black\", \"label\": \"車\"}, {\"id\": \"black-horse-1\", \"type\": \"horse\", \"color\": \"black\", \"label\": \"馬\"}, {\"id\": \"black-elephant-2\", \"type\": \"elephant\", \"color\": \"black\", \"label\": \"象\"}, {\"id\": \"black-advisor-3\", \"type\": \"advisor\", \"color\": \"black\", \"label\": \"士\"}, {\"id\": \"black-general-4\", \"type\": \"general\", \"color\": \"black\", \"label\": \"將\"}, {\"id\": \"black-advisor-5\", \"type\": \"advisor\", \"color\": \"black\", \"label\": \"士\"}, {\"id\": \"black-elephant-6\", \"type\": \"elephant\", \"color\": \"black\", \"label\": \"象\"}, {\"id\": \"black-horse-7\", \"type\": \"horse\", \"color\": \"black\", \"label\": \"馬\"}, {\"id\": \"black-rook-8\", \"type\": \"rook\", \"color\": \"black\", \"label\": \"車\"}], [null, null, null, null, null, null, null, null, null], [null, {\"id\": \"black-cannon-1\", \"type\": \"cannon\", \"color\": \"black\", \"label\": \"砲\"}, null, null, null, null, null, {\"id\": \"black-cannon-7\", \"type\": \"cannon\", \"color\": \"black\", \"label\": \"砲\"}, null], [{\"id\": \"black-soldier-0\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-2\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-4\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-6\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-8\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}], [null, null, null, null, null, null, null, null, null], [null, null, null, null, null, null, null, null, null], [{\"id\": \"red-soldier-0\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-2\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-4\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-6\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-8\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}], [null, {\"id\": \"red-cannon-1\", \"type\": \"cannon\", \"color\": \"red\", \"label\": \"炮\"}, null, null, null, null, null, {\"id\": \"red-cannon-7\", \"type\": \"cannon\", \"color\": \"red\", \"label\": \"炮\"}, null], [null, null, null, null, null, null, null, null, null], [{\"id\": \"red-rook-0\", \"type\": \"rook\", \"color\": \"red\", \"label\": \"俥\"}, {\"id\": \"red-horse-1\", \"type\": \"horse\", \"color\": \"red\", \"label\": \"傌\"}, {\"id\": \"red-elephant-2\", \"type\": \"elephant\", \"color\": \"red\", \"label\": \"相\"}, {\"id\": \"red-advisor-3\", \"type\": \"advisor\", \"color\": \"red\", \"label\": \"仕\"}, {\"id\": \"red-general-4\", \"type\": \"general\", \"color\": \"red\", \"label\": \"帥\"}, {\"id\": \"red-advisor-5\", \"type\": \"advisor\", \"color\": \"red\", \"label\": \"仕\"}, {\"id\": \"red-elephant-6\", \"type\": \"elephant\", \"color\": \"red\", \"label\": \"相\"}, {\"id\": \"red-horse-7\", \"type\": \"horse\", \"color\": \"red\", \"label\": \"傌\"}, {\"id\": \"red-rook-8\", \"type\": \"rook\", \"color\": \"red\", \"label\": \"俥\"}]]',2,'TIMEOUT',0,'2026-11-29 17:08:50.518668','2026-11-29 17:08:50.518668',NULL,'2026-11-29 17:18:50.691985','2026-11-29 17:08:50.518668','2026-11-29 19:01:10.150520',1,0),(26,30,2,3,'BLACK_WON','RED',600,0,0,600000,'[[{\"id\": \"black-rook-0\", \"type\": \"rook\", \"color\": \"black\", \"label\": \"車\"}, {\"id\": \"black-horse-1\", \"type\": \"horse\", \"color\": \"black\", \"label\": \"馬\"}, {\"id\": \"black-elephant-2\", \"type\": \"elephant\", \"color\": \"black\", \"label\": \"象\"}, {\"id\": \"black-advisor-3\", \"type\": \"advisor\", \"color\": \"black\", \"label\": \"士\"}, {\"id\": \"black-general-4\", \"type\": \"general\", \"color\": \"black\", \"label\": \"將\"}, {\"id\": \"black-advisor-5\", \"type\": \"advisor\", \"color\": \"black\", \"label\": \"士\"}, {\"id\": \"black-elephant-6\", \"type\": \"elephant\", \"color\": \"black\", \"label\": \"象\"}, {\"id\": \"black-horse-7\", \"type\": \"horse\", \"color\": \"black\", \"label\": \"馬\"}, {\"id\": \"black-rook-8\", \"type\": \"rook\", \"color\": \"black\", \"label\": \"車\"}], [null, null, null, null, null, null, null, null, null], [null, {\"id\": \"black-cannon-1\", \"type\": \"cannon\", \"color\": \"black\", \"label\": \"砲\"}, null, null, null, null, null, {\"id\": \"black-cannon-7\", \"type\": \"cannon\", \"color\": \"black\", \"label\": \"砲\"}, null], [{\"id\": \"black-soldier-0\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-2\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-4\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-6\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-8\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}], [null, null, null, null, null, null, null, null, null], [null, null, null, null, null, null, null, null, null], [{\"id\": \"red-soldier-0\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-2\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-4\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-6\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-8\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}], [null, {\"id\": \"red-cannon-1\", \"type\": \"cannon\", \"color\": \"red\", \"label\": \"炮\"}, null, null, null, null, null, {\"id\": \"red-cannon-7\", \"type\": \"cannon\", \"color\": \"red\", \"label\": \"炮\"}, null], [null, null, null, null, null, null, null, null, null], [{\"id\": \"red-rook-0\", \"type\": \"rook\", \"color\": \"red\", \"label\": \"俥\"}, {\"id\": \"red-horse-1\", \"type\": \"horse\", \"color\": \"red\", \"label\": \"傌\"}, {\"id\": \"red-elephant-2\", \"type\": \"elephant\", \"color\": \"red\", \"label\": \"相\"}, {\"id\": \"red-advisor-3\", \"type\": \"advisor\", \"color\": \"red\", \"label\": \"仕\"}, {\"id\": \"red-general-4\", \"type\": \"general\", \"color\": \"red\", \"label\": \"帥\"}, {\"id\": \"red-advisor-5\", \"type\": \"advisor\", \"color\": \"red\", \"label\": \"仕\"}, {\"id\": \"red-elephant-6\", \"type\": \"elephant\", \"color\": \"red\", \"label\": \"相\"}, {\"id\": \"red-horse-7\", \"type\": \"horse\", \"color\": \"red\", \"label\": \"傌\"}, {\"id\": \"red-rook-8\", \"type\": \"rook\", \"color\": \"red\", \"label\": \"俥\"}]]',3,'TIMEOUT',0,'2026-11-30 19:14:25.777757','2026-11-30 19:14:25.777757',NULL,'2026-11-30 19:24:25.997887','2026-11-30 19:14:25.777757','2026-11-30 19:24:25.997887',0,0),(27,32,2,3,'BLACK_WON','RED',600,0,0,600000,'[[{\"id\": \"black-rook-0\", \"type\": \"rook\", \"color\": \"black\", \"label\": \"車\"}, {\"id\": \"black-horse-1\", \"type\": \"horse\", \"color\": \"black\", \"label\": \"馬\"}, {\"id\": \"black-elephant-2\", \"type\": \"elephant\", \"color\": \"black\", \"label\": \"象\"}, {\"id\": \"black-advisor-3\", \"type\": \"advisor\", \"color\": \"black\", \"label\": \"士\"}, {\"id\": \"black-general-4\", \"type\": \"general\", \"color\": \"black\", \"label\": \"將\"}, {\"id\": \"black-advisor-5\", \"type\": \"advisor\", \"color\": \"black\", \"label\": \"士\"}, {\"id\": \"black-elephant-6\", \"type\": \"elephant\", \"color\": \"black\", \"label\": \"象\"}, {\"id\": \"black-horse-7\", \"type\": \"horse\", \"color\": \"black\", \"label\": \"馬\"}, {\"id\": \"black-rook-8\", \"type\": \"rook\", \"color\": \"black\", \"label\": \"車\"}], [null, null, null, null, null, null, null, null, null], [null, {\"id\": \"black-cannon-1\", \"type\": \"cannon\", \"color\": \"black\", \"label\": \"砲\"}, null, null, null, null, null, {\"id\": \"black-cannon-7\", \"type\": \"cannon\", \"color\": \"black\", \"label\": \"砲\"}, null], [{\"id\": \"black-soldier-0\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-2\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-4\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-6\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}, null, {\"id\": \"black-soldier-8\", \"type\": \"soldier\", \"color\": \"black\", \"label\": \"卒\"}], [null, null, null, null, null, null, null, null, null], [null, null, null, null, null, null, null, null, null], [{\"id\": \"red-soldier-0\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-2\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-4\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-6\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}, null, {\"id\": \"red-soldier-8\", \"type\": \"soldier\", \"color\": \"red\", \"label\": \"兵\"}], [null, {\"id\": \"red-cannon-1\", \"type\": \"cannon\", \"color\": \"red\", \"label\": \"炮\"}, null, null, null, null, null, {\"id\": \"red-cannon-7\", \"type\": \"cannon\", \"color\": \"red\", \"label\": \"炮\"}, null], [null, null, null, null, null, null, null, null, null], [{\"id\": \"red-rook-0\", \"type\": \"rook\", \"color\": \"red\", \"label\": \"俥\"}, {\"id\": \"red-horse-1\", \"type\": \"horse\", \"color\": \"red\", \"label\": \"傌\"}, {\"id\": \"red-elephant-2\", \"type\": \"elephant\", \"color\": \"red\", \"label\": \"相\"}, {\"id\": \"red-advisor-3\", \"type\": \"advisor\", \"color\": \"red\", \"label\": \"仕\"}, {\"id\": \"red-general-4\", \"type\": \"general\", \"color\": \"red\", \"label\": \"帥\"}, {\"id\": \"red-advisor-5\", \"type\": \"advisor\", \"color\": \"red\", \"label\": \"仕\"}, {\"id\": \"red-elephant-6\", \"type\": \"elephant\", \"color\": \"red\", \"label\": \"相\"}, {\"id\": \"red-horse-7\", \"type\": \"horse\", \"color\": \"red\", \"label\": \"傌\"}, {\"id\": \"red-rook-8\", \"type\": \"rook\", \"color\": \"red\", \"label\": \"俥\"}]]',3,'TIMEOUT',0,'2026-11-30 20:31:10.628712','2026-11-30 20:31:10.628712',NULL,'2026-11-30 20:41:11.509379','2026-11-30 20:31:10.632394','2026-11-30 20:41:11.511379',0,0);
/*!40000 ALTER TABLE `matches` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `moves`
--

DROP TABLE IF EXISTS `moves`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `moves` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `match_id` bigint unsigned NOT NULL,
  `move_number` int unsigned NOT NULL,
  `player_user_id` bigint unsigned NOT NULL,
  `player_color` varchar(5) NOT NULL,
  `piece_type` varchar(20) NOT NULL,
  `piece_label` varchar(10) NOT NULL,
  `from_row` tinyint unsigned NOT NULL,
  `from_col` tinyint unsigned NOT NULL,
  `to_row` tinyint unsigned NOT NULL,
  `to_col` tinyint unsigned NOT NULL,
  `captured_piece_type` varchar(20) DEFAULT NULL,
  `captured_piece_label` varchar(10) DEFAULT NULL,
  `move_duration_ms` bigint unsigned NOT NULL DEFAULT '0',
  `moved_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_moves_match_number` (`match_id`,`move_number`),
  KEY `idx_moves_player` (`player_user_id`),
  KEY `idx_moves_match_time` (`match_id`,`moved_at`),
  CONSTRAINT `fk_moves_match` FOREIGN KEY (`match_id`) REFERENCES `matches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_moves_player` FOREIGN KEY (`player_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_moves_color` CHECK ((`player_color` in (_utf8mb4'RED',_utf8mb4'BLACK'))),
  CONSTRAINT `chk_moves_from_position` CHECK (((`from_row` <= 9) and (`from_col` <= 8))),
  CONSTRAINT `chk_moves_to_position` CHECK (((`to_row` <= 9) and (`to_col` <= 8)))
) ENGINE=InnoDB AUTO_INCREMENT=88 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `moves`
--

LOCK TABLES `moves` WRITE;
/*!40000 ALTER TABLE `moves` DISABLE KEYS */;
INSERT INTO `moves` VALUES (86,20,1,2,'RED','cannon','炮',7,1,7,4,NULL,NULL,6234,'2026-11-28 21:10:55.925750'),(87,20,2,3,'BLACK','cannon','砲',2,1,2,4,NULL,NULL,13548,'2026-11-28 21:11:09.470682');
/*!40000 ALTER TABLE `moves` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `notifications`
--

DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `notifications` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `recipient_id` bigint unsigned NOT NULL,
  `actor_id` bigint unsigned DEFAULT NULL,
  `notification_type` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `title` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `message` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL,
  `target_url` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `reference_id` bigint unsigned DEFAULT NULL,
  `reference_code` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `read_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_notifications_recipient_created` (`recipient_id`,`created_at`),
  KEY `idx_notifications_recipient_read` (`recipient_id`,`read_at`),
  KEY `fk_notifications_actor` (`actor_id`),
  CONSTRAINT `fk_notifications_actor` FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_notifications_recipient` FOREIGN KEY (`recipient_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `notifications`
--

LOCK TABLES `notifications` WRITE;
/*!40000 ALTER TABLE `notifications` DISABLE KEYS */;
INSERT INTO `notifications` VALUES (1,2,4,'FRIEND_REQUEST_RECEIVED','Lời mời kết bạn mới','Quốc Trường nè cưng đã gửi lời mời kết bạn cho bạn.','/friends',2,NULL,'2026-11-30 21:57:41','2026-11-30 21:57:44'),(2,4,2,'FRIEND_REQUEST_DECLINED','Lời mời kết bạn đã bị từ chối','Quốc Trường đã từ chối lời mời kết bạn của bạn.','/friends',2,NULL,'2026-11-30 21:57:53','2026-11-30 21:57:59'),(3,2,4,'FRIEND_REQUEST_RECEIVED','Lời mời kết bạn mới','Quốc Trường nè cưng đã gửi lời mời kết bạn cho bạn.','/friends',2,NULL,'2026-11-30 21:58:26','2026-11-30 21:58:33'),(4,4,2,'FRIEND_REQUEST_ACCEPTED','Lời mời kết bạn được chấp nhận','Quốc Trường đã chấp nhận lời mời kết bạn của bạn.','/friends',2,NULL,'2026-11-30 21:58:36','2026-11-30 21:58:40');
/*!40000 ALTER TABLE `notifications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `room_invitations`
--

DROP TABLE IF EXISTS `room_invitations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `room_invitations` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `room_id` bigint unsigned NOT NULL,
  `inviter_user_id` bigint unsigned NOT NULL,
  `invitee_user_id` bigint unsigned NOT NULL,
  `invitation_status` varchar(20) NOT NULL DEFAULT 'PENDING',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `responded_at` datetime(6) DEFAULT NULL,
  `expires_at` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_invitations_room` (`room_id`),
  KEY `idx_invitations_inviter` (`inviter_user_id`),
  KEY `idx_invitations_invitee_status` (`invitee_user_id`,`invitation_status`),
  CONSTRAINT `fk_invitations_invitee` FOREIGN KEY (`invitee_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_invitations_inviter` FOREIGN KEY (`inviter_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_invitations_room` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_invitations_status` CHECK ((`invitation_status` in (_utf8mb4'PENDING',_utf8mb4'ACCEPTED',_utf8mb4'DECLINED',_utf8mb4'CANCELLED',_utf8mb4'EXPIRED')))
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `room_invitations`
--

LOCK TABLES `room_invitations` WRITE;
/*!40000 ALTER TABLE `room_invitations` DISABLE KEYS */;
INSERT INTO `room_invitations` VALUES (6,32,2,3,'ACCEPTED','2026-11-30 19:55:59.875336','2026-11-30 19:56:11.369065','2026-11-30 20:10:59.875336'),(7,33,2,3,'ACCEPTED','2026-11-30 20:45:48.912235','2026-11-30 20:46:09.221546','2026-11-30 21:00:48.912235'),(8,34,4,2,'ACCEPTED','2026-11-30 21:58:54.222752','2026-11-30 21:59:22.407207','2026-11-30 22:13:54.205415');
/*!40000 ALTER TABLE `room_invitations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `room_members`
--

DROP TABLE IF EXISTS `room_members`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `room_members` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `room_id` bigint unsigned NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `player_color` varchar(5) NOT NULL,
  `is_ready` tinyint(1) NOT NULL DEFAULT '0',
  `joined_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_room_members_room_user` (`room_id`,`user_id`),
  UNIQUE KEY `uk_room_members_room_color` (`room_id`,`player_color`),
  KEY `idx_room_members_user` (`user_id`),
  CONSTRAINT `fk_room_members_room` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_room_members_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_room_members_color` CHECK ((`player_color` in (_utf8mb4'RED',_utf8mb4'BLACK')))
) ENGINE=InnoDB AUTO_INCREMENT=69 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `room_members`
--

LOCK TABLES `room_members` WRITE;
/*!40000 ALTER TABLE `room_members` DISABLE KEYS */;
INSERT INTO `room_members` VALUES (49,26,2,'RED',1,'2026-11-28 21:09:38.718963'),(51,26,3,'BLACK',1,'2026-11-28 21:10:34.057779'),(53,27,3,'BLACK',1,'2026-11-29 13:42:56.814462'),(54,27,2,'RED',1,'2026-11-29 13:43:09.157026'),(55,28,2,'RED',1,'2026-11-29 14:06:54.302226'),(56,28,3,'BLACK',1,'2026-11-29 14:25:48.773635'),(57,29,3,'RED',1,'2026-11-29 16:30:24.638455'),(58,29,2,'BLACK',1,'2026-11-29 16:30:29.848424'),(59,30,2,'RED',1,'2026-11-30 19:11:28.675930'),(60,30,3,'BLACK',1,'2026-11-30 19:13:46.124639'),(62,32,2,'RED',1,'2026-11-30 19:54:59.207815'),(64,32,3,'BLACK',1,'2026-11-30 20:30:47.912822');
/*!40000 ALTER TABLE `room_members` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `rooms`
--

DROP TABLE IF EXISTS `rooms`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `rooms` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `room_code` varchar(20) NOT NULL,
  `room_name` varchar(100) NOT NULL,
  `creator_id` bigint unsigned NOT NULL,
  `visibility` varchar(20) NOT NULL DEFAULT 'PUBLIC',
  `password_hash` varchar(100) DEFAULT NULL,
  `room_status` varchar(20) NOT NULL DEFAULT 'WAITING',
  `max_players` tinyint unsigned NOT NULL DEFAULT '2',
  `time_limit_seconds` int unsigned NOT NULL DEFAULT '600',
  `increment_seconds` int unsigned NOT NULL DEFAULT '0',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_rooms_room_code` (`room_code`),
  KEY `idx_rooms_creator` (`creator_id`),
  KEY `idx_rooms_status` (`room_status`),
  KEY `idx_rooms_visibility` (`visibility`),
  CONSTRAINT `fk_rooms_creator` FOREIGN KEY (`creator_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_rooms_max_players` CHECK ((`max_players` = 2))
) ENGINE=InnoDB AUTO_INCREMENT=35 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `rooms`
--

LOCK TABLES `rooms` WRITE;
/*!40000 ALTER TABLE `rooms` DISABLE KEYS */;
INSERT INTO `rooms` VALUES (24,'6GCF3U2V','QT',2,'PUBLIC','$2a$10$RfYQ/hOCVgQyH1t5rohEq.eTslGuwUoXWDuWEoVMqXJ.b9CqWd6sO','CLOSED',2,600,0,'2026-11-26 13:51:45.302261','2026-11-26 13:52:08.841401'),(25,'WQLZHDJK','QT',2,'PUBLIC','$2a$10$hrjCRO4w3J0dK/IOrxe9yerb9cx6qv/ND1UCx9NPONj19NaG.CqZC','CLOSED',2,600,0,'2026-11-26 13:52:17.808959','2026-11-26 14:04:24.260897'),(26,'DYZZKAXJ','Test',2,'PUBLIC',NULL,'FINISHED',2,600,0,'2026-11-28 21:09:38.705231','2026-11-28 21:21:04.081220'),(27,'RPA42A2Q','a',3,'PUBLIC',NULL,'FINISHED',2,600,0,'2026-11-29 13:41:59.682765','2026-11-29 13:53:13.807491'),(28,'HPFF9RHE','Phong kiem tra chat',2,'PUBLIC',NULL,'FINISHED',2,600,0,'2026-11-29 14:06:54.270404','2026-11-29 14:36:06.748902'),(29,'TB64VXGW','a',3,'PUBLIC',NULL,'FINISHED',2,600,0,'2026-11-29 16:30:24.583528','2026-11-29 17:18:50.696598'),(30,'5PF23JQF','a',2,'PUBLIC',NULL,'FINISHED',2,600,0,'2026-11-30 19:11:28.618071','2026-11-30 19:24:25.997887'),(31,'EVEN76G8','a',3,'PUBLIC',NULL,'CLOSED',2,600,0,'2026-11-30 19:43:13.137772','2026-11-30 19:43:19.859509'),(32,'RNVMFDY7','a',2,'PUBLIC',NULL,'FINISHED',2,600,0,'2026-11-30 19:54:59.207815','2026-11-30 20:41:11.512379'),(33,'RS6S2CSQ','a',2,'PUBLIC',NULL,'CLOSED',2,600,0,'2026-11-30 20:45:44.305552','2026-11-30 21:57:09.031838'),(34,'B7HZH9S5','a',4,'PUBLIC',NULL,'CLOSED',2,600,0,'2026-11-30 21:58:49.620916','2026-11-30 21:59:28.263870');
/*!40000 ALTER TABLE `rooms` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `saved_games`
--

DROP TABLE IF EXISTS `saved_games`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `saved_games` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `match_id` bigint unsigned DEFAULT NULL,
  `save_name` varchar(100) NOT NULL,
  `game_mode` varchar(20) NOT NULL,
  `current_turn` varchar(5) NOT NULL DEFAULT 'RED',
  `board_state` json NOT NULL,
  `last_move` json DEFAULT NULL,
  `move_history` json NOT NULL,
  `ai_difficulty` varchar(20) DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  KEY `idx_saved_games_user_updated` (`user_id`,`updated_at`),
  KEY `idx_saved_games_match` (`match_id`),
  CONSTRAINT `fk_saved_games_match` FOREIGN KEY (`match_id`) REFERENCES `matches` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_saved_games_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_saved_games_mode` CHECK ((`game_mode` in (_utf8mb4'COMPUTER',_utf8mb4'LOCAL',_utf8mb4'ONLINE'))),
  CONSTRAINT `chk_saved_games_turn` CHECK ((`current_turn` in (_utf8mb4'RED',_utf8mb4'BLACK')))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `saved_games`
--

LOCK TABLES `saved_games` WRITE;
/*!40000 ALTER TABLE `saved_games` DISABLE KEYS */;
/*!40000 ALTER TABLE `saved_games` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `username` varchar(50) NOT NULL,
  `email` varchar(254) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `display_name` varchar(80) NOT NULL,
  `avatar_url` varchar(500) DEFAULT NULL,
  `user_role` varchar(20) NOT NULL DEFAULT 'USER',
  `account_status` varchar(20) NOT NULL DEFAULT 'ACTIVE',
  `email_verified` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `last_login_at` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_users_username` (`username`),
  UNIQUE KEY `uk_users_email` (`email`),
  KEY `idx_users_status` (`account_status`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (1,'player_test_02','player_test_02@example.com','$2a$10$7rGycF9uZFyzcsBpm4ie5eGPg/xElYzXhZmrii.YHVCdkI.sz8Ps.','Nguoi choi thu',NULL,'USER','ACTIVE',0,'2026-11-24 01:00:39.717406','2026-11-24 01:53:03.229019','2026-11-24 01:53:03.220015'),(2,'QTboyvn','vodinhquoctruong290505@gmail.com','$2a$10$DUgQaBxCIZkP7DJ38W9CueA9h0ByF5xu0o6nDVF1a9tdtQI6ELJni','Quốc Trường',NULL,'USER','ACTIVE',0,'2026-11-24 01:29:17.546750','2026-12-01 12:50:34.859627','2026-12-01 12:50:34.828305'),(3,'QTboyvn2905','vodinhquoctruong123@gmail.com','$2a$10$u.zNs.5pQFClxNQBtQ4t2OtDkGEaPqGwbtr.9XzN.ikhWXJDqWb.6','Quốc Trường 2',NULL,'USER','ACTIVE',0,'2026-11-24 03:18:07.203728','2026-11-30 20:45:57.237173','2026-11-30 20:45:57.236544'),(4,'QTboyvn2005','vdqtruong05@gmail.com','$2a$10$m.qEPAJwCeM9OiXpbddy9OAF3eM9akelt2g7LecXDOFSfVX8lzAzm','Quốc Trường nè cưng',NULL,'USER','ACTIVE',0,'2026-11-30 20:51:51.756283','2026-11-30 21:53:54.112033','2026-11-30 21:53:54.112033');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping events for database 'ky_dao_tranh_hung'
--

--
-- Dumping routines for database 'ky_dao_tranh_hung'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-03 21:14:32

-- =====================================================================
-- BỔ SUNG CỘT & RÀNG BUỘC CHO CÁC CHỨC NĂNG MỚI (V2)
-- =====================================================================
ALTER TABLE `users`
    ADD COLUMN `elo_rating`   INT          NOT NULL DEFAULT 1200 AFTER `email_verified`,
    ADD COLUMN `games_played` INT UNSIGNED NOT NULL DEFAULT 0    AFTER `elo_rating`,
    ADD COLUMN `wins`         INT UNSIGNED NOT NULL DEFAULT 0    AFTER `games_played`,
    ADD COLUMN `losses`       INT UNSIGNED NOT NULL DEFAULT 0    AFTER `wins`,
    ADD COLUMN `draws`        INT UNSIGNED NOT NULL DEFAULT 0    AFTER `losses`,
    ADD KEY `idx_users_elo` (`elo_rating`);

ALTER TABLE `matches`
    ADD COLUMN `draw_offered_by`     VARCHAR(5) DEFAULT NULL AFTER `black_rematch_requested`,
    ADD COLUMN `red_rating_before`   INT        DEFAULT NULL AFTER `draw_offered_by`,
    ADD COLUMN `black_rating_before` INT        DEFAULT NULL AFTER `red_rating_before`,
    ADD COLUMN `red_rating_change`   INT        DEFAULT NULL AFTER `black_rating_before`,
    ADD COLUMN `black_rating_change` INT        DEFAULT NULL AFTER `red_rating_change`;

ALTER TABLE `matches`
    ADD CONSTRAINT `chk_matches_draw_offer` CHECK (
        `draw_offered_by` IS NULL OR `draw_offered_by` IN ('RED', 'BLACK')
    );

ALTER TABLE `moves`
    ADD COLUMN `gives_check`  TINYINT(1)  NOT NULL DEFAULT 0 AFTER `move_duration_ms`,
    ADD COLUMN `position_key` VARCHAR(91) DEFAULT NULL       AFTER `gives_check`,
    ADD KEY `idx_moves_match_position` (`match_id`, `position_key`);

