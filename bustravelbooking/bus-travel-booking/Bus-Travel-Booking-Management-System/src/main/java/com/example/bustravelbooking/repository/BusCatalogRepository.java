package com.example.bustravelbooking.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.example.bustravelbooking.entity.Bus;

import jakarta.persistence.LockModeType;

@Repository
public interface BusCatalogRepository extends JpaRepository<Bus, Long> {

    List<Bus> findBySourceIgnoreCaseAndDestinationIgnoreCaseAndActiveTrueOrderByDepartureTimeAsc(
            String source, String destination);

    List<Bus> findAllByOrderByIdDesc();

    Optional<Bus> findByBusNumberIgnoreCase(String busNumber);

    long countByActiveTrue();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT b FROM Bus b WHERE b.id = :id")
    Optional<Bus> findByIdForUpdate(@Param("id") Long id);

    @Query("SELECT DISTINCT b.source FROM Bus b WHERE b.active = true ORDER BY b.source ASC")
    List<String> findDistinctActiveSources();

    @Query("SELECT DISTINCT b.destination FROM Bus b WHERE b.active = true ORDER BY b.destination ASC")
    List<String> findDistinctActiveDestinations();
}
