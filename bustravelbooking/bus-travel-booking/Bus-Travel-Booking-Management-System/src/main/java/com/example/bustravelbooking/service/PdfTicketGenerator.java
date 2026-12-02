package com.example.bustravelbooking.service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Component;

import com.example.bustravelbooking.dto.PassengerDTO;
import com.example.bustravelbooking.dto.TicketBookingResponseDTO;

/**
 * Pure-Java PDF 1.4 ticket generator producing genuine downloadable PDF documents
 * without requiring external third-party PDF dependencies.
 */
@Component
public class PdfTicketGenerator {

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd MMM yyyy");
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("hh:mm a");
    private static final DateTimeFormatter DT_FMT = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a");

    public byte[] generateTicketPdf(TicketBookingResponseDTO t) {
        StringBuilder cs = new StringBuilder();

        // Page dimensions: A4 595 x 842
        // Top Navy Header Banner
        fillRect(cs, 0, 725, 595, 117, 0.043, 0.114, 0.227);
        // Coral Accent Strip
        fillRect(cs, 0, 720, 595, 5, 0.847, 0.306, 0.333);

        // Brand Header Text
        drawText(cs, "F2", 22, 40, 792, 1, 1, 1, "RouteOne Travels");
        drawText(cs, "F1", 10, 40, 772, 0.78, 0.85, 0.95, "OFFICIAL E-TICKET & RESERVATION VOUCHER");
        drawText(cs, "F1", 9, 40, 750, 0.72, 0.80, 0.90, "24x7 Support: support@routeone.in  |  No Online Payment Required");

        // PNR Box on right of header
        fillRect(cs, 385, 742, 170, 62, 0.09, 0.20, 0.36);
        drawText(cs, "F1", 8, 398, 788, 0.75, 0.84, 0.96, "BOOKING ID / PNR");
        drawText(cs, "F2", 15, 398, 768, 1, 0.72, 0.30, safe(t.getBookingCode()));
        String statusText = t.getStatus() != null ? t.getStatus().name() : "CONFIRMED";
        boolean isCancelled = "CANCELLED".equalsIgnoreCase(statusText);
        drawText(cs, "F2", 9, 398, 751,
                isCancelled ? 1.0 : 0.35,
                isCancelled ? 0.45 : 0.92,
                isCancelled ? 0.45 : 0.65,
                "STATUS: " + statusText);

        // Route Summary Card
        fillRect(cs, 40, 615, 515, 86, 0.965, 0.975, 0.992);
        strokeRect(cs, 40, 615, 515, 86, 0.85, 0.89, 0.94);

        drawText(cs, "F1", 8, 56, 682, 0.42, 0.48, 0.56, "FROM");
        drawText(cs, "F2", 16, 56, 662, 0.07, 0.14, 0.26, safe(t.getSource()));
        drawText(cs, "F1", 9, 56, 644, 0.30, 0.37, 0.47, "Departs: " + fmtTime(t.getDepartureTime()));
        drawText(cs, "F1", 8, 56, 628, 0.42, 0.48, 0.56, "Boarding: " + truncate(t.getBoardingPoint(), 34));

        drawText(cs, "F2", 11, 268, 666, 0.847, 0.306, 0.333, "------>");
        drawText(cs, "F1", 9, 266, 648, 0.35, 0.42, 0.52, safe(t.getDuration()));

        drawText(cs, "F1", 8, 355, 682, 0.42, 0.48, 0.56, "TO");
        drawText(cs, "F2", 16, 355, 662, 0.07, 0.14, 0.26, safe(t.getDestination()));
        drawText(cs, "F1", 9, 355, 644, 0.30, 0.37, 0.47, "Arrives: " + fmtTime(t.getArrivalTime()));
        drawText(cs, "F1", 8, 355, 628, 0.42, 0.48, 0.56, "Dropping: " + truncate(t.getDroppingPoint(), 34));

        // Journey & Bus Details Grid
        fillRect(cs, 40, 520, 515, 80, 1, 1, 1);
        strokeRect(cs, 40, 520, 515, 80, 0.86, 0.90, 0.94);
        drawLine(cs, 212, 520, 212, 600, 0.90, 0.92, 0.95);
        drawLine(cs, 384, 520, 384, 600, 0.90, 0.92, 0.95);
        drawLine(cs, 40, 560, 555, 560, 0.90, 0.92, 0.95);

        drawCell(cs, 52, 585, "BUS OPERATOR", truncate(t.getOperatorName(), 26));
        drawCell(cs, 224, 585, "BUS NUMBER", safe(t.getBusNumber()));
        drawCell(cs, 396, 585, "BUS TYPE", truncate(t.getBusType(), 24));

        drawCell(cs, 52, 545, "JOURNEY DATE", t.getJourneyDate() != null ? t.getJourneyDate().format(DATE_FMT) : "-");
        drawCell(cs, 224, 545, "SELECTED SEATS", truncate(t.getSeatNumbers(), 24));
        drawCell(cs, 396, 545, "PASSENGERS", String.valueOf(t.getNumberOfPassengers() != null ? t.getNumberOfPassengers() : 1));

        // Contact Information Strip
        fillRect(cs, 40, 466, 515, 42, 0.98, 0.985, 0.995);
        strokeRect(cs, 40, 466, 515, 42, 0.86, 0.90, 0.94);
        drawCell(cs, 52, 493, "PRIMARY CONTACT", truncate(t.getPrimaryPassengerName(), 26));
        drawCell(cs, 224, 493, "MOBILE NUMBER", safe(t.getMobileNumber()));
        drawCell(cs, 396, 493, "EMAIL ADDRESS", truncate(t.getEmail(), 28));

        // Passenger Details Table Header
        drawText(cs, "F2", 11, 40, 442, 0.07, 0.14, 0.26, "Passenger Details");
        fillRect(cs, 40, 412, 515, 22, 0.07, 0.16, 0.31);
        drawText(cs, "F2", 8.5, 52, 419, 1, 1, 1, "#");
        drawText(cs, "F2", 8.5, 80, 419, 1, 1, 1, "PASSENGER NAME");
        drawText(cs, "F2", 8.5, 310, 419, 1, 1, 1, "AGE");
        drawText(cs, "F2", 8.5, 375, 419, 1, 1, 1, "GENDER");
        drawText(cs, "F2", 8.5, 470, 419, 1, 1, 1, "SEAT NO.");

        List<PassengerDTO> passengers = t.getPassengers() != null ? t.getPassengers() : List.of();
        int y = 390;
        int idx = 1;
        for (PassengerDTO p : passengers) {
            if (y < 200) {
                break;
            }
            if (idx % 2 == 0) {
                fillRect(cs, 40, y - 6, 515, 22, 0.97, 0.98, 0.995);
            }
            strokeRect(cs, 40, y - 6, 515, 22, 0.90, 0.92, 0.95);
            drawText(cs, "F1", 9.5, 52, y + 2, 0.25, 0.30, 0.38, String.valueOf(idx));
            drawText(cs, "F2", 9.5, 80, y + 2, 0.07, 0.14, 0.26, truncate(p.getFullName(), 36));
            drawText(cs, "F1", 9.5, 310, y + 2, 0.25, 0.30, 0.38, String.valueOf(p.getAge()));
            drawText(cs, "F1", 9.5, 375, y + 2, 0.25, 0.30, 0.38, safe(p.getGender()));
            drawText(cs, "F2", 9.5, 470, y + 2, 0.14, 0.38, 0.85, safe(p.getSeatNumber()));
            y -= 22;
            idx++;
        }

        // Fare Summary Box
        int fareTop = Math.min(y - 16, 260);
        if (fareTop < 170) {
            fareTop = 170;
        }
        fillRect(cs, 40, fareTop - 72, 515, 72, 0.95, 0.97, 1.0);
        strokeRect(cs, 40, fareTop - 72, 515, 72, 0.78, 0.85, 0.96);

        drawText(cs, "F2", 10.5, 55, fareTop - 22, 0.07, 0.14, 0.26, "Fare & Booking Summary");
        drawText(cs, "F1", 9, 55, fareTop - 40, 0.35, 0.42, 0.52,
                "Price Per Seat: Rs. " + safeNum(t.getPricePerSeat()) + "   x   "
                        + (t.getNumberOfPassengers() != null ? t.getNumberOfPassengers() : 1) + " Passenger(s)");
        drawText(cs, "F1", 8.5, 55, fareTop - 57, 0.35, 0.42, 0.52,
                "Booked On: " + (t.getBookingDate() != null ? t.getBookingDate().format(DT_FMT) : "-")
                        + "   |   Booking Mode: Direct Reservation (No Online Payment)");

        drawText(cs, "F1", 8.5, 430, fareTop - 24, 0.35, 0.42, 0.52, "TOTAL TICKET AMOUNT");
        drawText(cs, "F2", 16, 430, fareTop - 48, 0.08, 0.52, 0.32, "Rs. " + safeNum(t.getTotalAmount()));

        // Terms & Footer
        drawLine(cs, 40, 100, 555, 100, 0.86, 0.90, 0.94);
        drawText(cs, "F2", 9, 40, 82, 0.07, 0.14, 0.26, "Important Travel Instructions:");
        drawText(cs, "F1", 8, 40, 68, 0.40, 0.46, 0.54, "1. Please arrive at the boarding point at least 15 minutes before departure.");
        drawText(cs, "F1", 8, 40, 56, 0.40, 0.46, 0.54, "2. Carry a valid government-issued photo ID along with this ticket (PNR: " + safe(t.getBookingCode()) + ").");
        drawText(cs, "F1", 8, 40, 44, 0.40, 0.46, 0.54, "3. Seats can be verified or cancelled anytime under My Bookings on RouteOne.");
        drawText(cs, "F1", 8, 40, 26, 0.55, 0.60, 0.68, "Generated by RouteOne Bus Travel Booking Management System");

        return assemblePdf(cs.toString().getBytes(StandardCharsets.ISO_8859_1));
    }

    private byte[] assemblePdf(byte[] contentStreamBytes) {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            List<Integer> offsets = new ArrayList<>();

            writeAscii(out, "%PDF-1.4\n");

            // Obj 1: Catalog
            offsets.add(out.size());
            writeAscii(out, "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

            // Obj 2: Pages
            offsets.add(out.size());
            writeAscii(out, "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

            // Obj 3: Page
            offsets.add(out.size());
            writeAscii(out, "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] "
                    + "/Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n");

            // Obj 4: Font Regular
            offsets.add(out.size());
            writeAscii(out, "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n");

            // Obj 5: Font Bold
            offsets.add(out.size());
            writeAscii(out, "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n");

            // Obj 6: Page Content Stream
            offsets.add(out.size());
            writeAscii(out, "6 0 obj\n<< /Length " + contentStreamBytes.length + " >>\nstream\n");
            out.write(contentStreamBytes);
            writeAscii(out, "\nendstream\nendobj\n");

            int xrefOffset = out.size();
            writeAscii(out, "xref\n0 " + (offsets.size() + 1) + "\n");
            writeAscii(out, "0000000000 65535 f \n");
            for (int off : offsets) {
                writeAscii(out, String.format("%010d 00000 n \n", off));
            }
            writeAscii(out, "trailer\n<< /Size " + (offsets.size() + 1) + " /Root 1 0 R >>\n");
            writeAscii(out, "startxref\n" + xrefOffset + "\n%%EOF\n");

            return out.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to generate PDF ticket", ex);
        }
    }

    private void writeAscii(ByteArrayOutputStream out, String s) throws IOException {
        out.write(s.getBytes(StandardCharsets.ISO_8859_1));
    }

    private void drawCell(StringBuilder cs, double x, double y, String label, String value) {
        drawText(cs, "F1", 7.5, x, y, 0.45, 0.52, 0.60, label);
        drawText(cs, "F2", 10, x, y - 14, 0.07, 0.14, 0.26, safe(value));
    }

    private void fillRect(StringBuilder cs, double x, double y, double w, double h, double r, double g, double b) {
        cs.append(String.format(java.util.Locale.US, "%.3f %.3f %.3f rg %.2f %.2f %.2f %.2f re f\n", r, g, b, x, y, w, h));
    }

    private void strokeRect(StringBuilder cs, double x, double y, double w, double h, double r, double g, double b) {
        cs.append(String.format(java.util.Locale.US, "%.3f %.3f %.3f RG 0.8 w %.2f %.2f %.2f %.2f re S\n", r, g, b, x, y, w, h));
    }

    private void drawLine(StringBuilder cs, double x1, double y1, double x2, double y2, double r, double g, double b) {
        cs.append(String.format(java.util.Locale.US, "%.3f %.3f %.3f RG 0.8 w %.2f %.2f m %.2f %.2f l S\n", r, g, b, x1, y1, x2, y2));
    }

    private void drawText(StringBuilder cs, String font, double size, double x, double y, double r, double g, double b, String text) {
        cs.append(String.format(java.util.Locale.US, "BT /%s %.1f Tf %.3f %.3f %.3f rg %.2f %.2f Td (%s) Tj ET\n",
                font, size, r, g, b, x, y, escapePdf(text)));
    }

    private String escapePdf(String text) {
        if (text == null) {
            return "";
        }
        StringBuilder sb = new StringBuilder();
        for (char c : text.toCharArray()) {
            if (c == '\\' || c == '(' || c == ')') {
                sb.append('\\').append(c);
            } else if (c >= 32 && c <= 126) {
                sb.append(c);
            } else if (c == '\u20B9') {
                sb.append("Rs.");
            } else {
                sb.append(' ');
            }
        }
        return sb.toString();
    }

    private String fmtTime(java.time.LocalTime time) {
        return time != null ? time.format(TIME_FMT) : "-";
    }

    private String safe(String s) {
        return s == null || s.isBlank() ? "-" : s.trim();
    }

    private String safeNum(java.math.BigDecimal n) {
        return n != null ? n.setScale(2, java.math.RoundingMode.HALF_UP).toPlainString() : "0.00";
    }

    private String truncate(String s, int max) {
        String clean = safe(s);
        return clean.length() > max ? clean.substring(0, max - 2) + ".." : clean;
    }
}
